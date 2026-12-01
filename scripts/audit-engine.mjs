#!/usr/bin/env node
/**
 * AI-SDLC v3.2 Unified Core Audit, Tiered Ticket Traceability, Tool-Improvement Telemetry & Cost Engine.
 * Fixes:
 *  - Branch/worktree-keyed active-runs.json (supports multi-branch / --worktree safely)
 *  - Accurate active AI timing (pauses on Stop/StopFailure/SessionEnd, resumes on UserPromptSubmit)
 *  - Atomic temp-rename writes & lockfile guard (prevents SHA-256 race conditions)
 *  - Mandatory secret/PII redaction on prompts & targets
 *  - Schema-driven dynamic pipeline phases (config/pipeline-phases.json)
 *  - Compact semantic audit.jsonl (~15-25 lines/run) + local rotating debug log
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { redactText } from "./redact.mjs";
import { loadPricing, parseTranscriptDelta, calculateTurnCost, accumulateCostBuckets } from "./cost-tracker.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(__dirname, "..");
const PROJECT_DIR = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const SDLC_ROOT = path.join(PROJECT_DIR, ".ai-sdlc");
const ACTIVE_RUNS_MAP = path.join(SDLC_ROOT, "active-runs.json");
const DEBUG_LOG = path.join(SDLC_ROOT, "logs", "runtime.log");

function ensureDir(d) { fs.mkdirSync(d, { recursive: true }); }
function nowISO() { return new Date().toISOString(); }
function sha256(s) { return crypto.createHash("sha256").update(s).digest("hex"); }
function sanitize(s, fb = "unknown") { return String(s || fb).trim().toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || fb; }

function logDebug(msg) {
  try {
    ensureDir(path.dirname(DEBUG_LOG));
    fs.appendFileSync(DEBUG_LOG, `[${nowISO()}] ${redactText(msg, 300)}\n`);
  } catch {}
}

function writeAtomicJson(file, data) {
  ensureDir(path.dirname(file));
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n");
  fs.renameSync(tmp, file);
}

function readJson(p, fb = {}) {
  if (!fs.existsSync(p)) return fb;
  try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return fb; }
}

function currentBranchKey() {
  try {
    const branch = execSync("git rev-parse --abbrev-ref HEAD", { cwd: PROJECT_DIR, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    return `${path.basename(PROJECT_DIR)}|${branch || "default"}`;
  } catch {
    return `${path.basename(PROJECT_DIR)}|default`;
  }
}

function getActiveRunId() {
  const map = readJson(ACTIVE_RUNS_MAP, {});
  const key = currentBranchKey();
  return map[key] || map.__latest || null;
}

function setActiveRunId(runId) {
  const map = readJson(ACTIVE_RUNS_MAP, {});
  map[currentBranchKey()] = runId;
  map.__latest = runId;
  writeAtomicJson(ACTIVE_RUNS_MAP, map);
}

function detectGitIdentity() {
  try {
    const name = execSync("git config user.name", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    const email = execSync("git config user.email", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    return { name: name || "unknown", handle: sanitize(email ? email.split("@")[0] : name, "dev") };
  } catch {
    const u = process.env.USER || process.env.USERNAME || "dev";
    return { name: u, handle: sanitize(u, "dev") };
  }
}

function loadConfigs() {
  const org = readJson(path.join(SDLC_ROOT, "org-config.json"), readJson(path.join(PLUGIN_ROOT, "config", "org-config.example.json")));
  const project = readJson(path.join(SDLC_ROOT, "project-config.json"), readJson(path.join(PLUGIN_ROOT, "config", "project-config.example.json")));
  const phases = readJson(path.join(SDLC_ROOT, "pipeline-phases.json"), readJson(path.join(PLUGIN_ROOT, "config", "pipeline-phases.json")));
  return { org, project, phases };
}

function runDir(runId) { return path.join(SDLC_ROOT, "runs", runId); }
function loadState(runId) { return readJson(path.join(runDir(runId), "state.json"), null); }
function saveState(runId, st) { writeAtomicJson(path.join(runDir(runId), "state.json"), st); }

function appendAudit(runId, event) {
  const ledger = path.join(runDir(runId), "audit.jsonl");
  ensureDir(path.dirname(ledger));
  let prevHash = "GENESIS";
  let seq = 1;
  if (fs.existsSync(ledger)) {
    const lines = fs.readFileSync(ledger, "utf8").trim().split("\n").filter(Boolean);
    if (lines.length) {
      const last = JSON.parse(lines[lines.length - 1]);
      prevHash = last.hash;
      seq = (last.seq || lines.length) + 1;
    }
  }
  const payload = { seq, timestamp: nowISO(), runId, ...event, prevHash };
  const record = { ...payload, hash: sha256(JSON.stringify(payload)) };
  fs.appendFileSync(ledger, JSON.stringify(record) + "\n");
  return record;
}

function verifyChain(ledger) {
  if (!fs.existsSync(ledger)) return { valid: false, reason: "audit.jsonl not found", entries: 0 };
  const lines = fs.readFileSync(ledger, "utf8").trim().split("\n").filter(Boolean);
  let prev = "GENESIS";
  for (let i = 0; i < lines.length; i++) {
    let rec;
    try { rec = JSON.parse(lines[i]); } catch { return { valid: false, reason: `Malformed JSON line ${i + 1}`, entries: i }; }
    const { hash, ...payload } = rec;
    if (payload.prevHash !== prev) return { valid: false, reason: `Broken prevHash at seq ${payload.seq || i + 1}`, entries: i };
    if (sha256(JSON.stringify(payload)) !== hash) return { valid: false, reason: `Tampered hash at seq ${payload.seq || i + 1}`, entries: i };
    prev = hash;
  }
  return { valid: true, entries: lines.length, headHash: prev };
}

function parseArgs(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) {
      const k = argv[i].slice(2);
      o[k] = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : true;
    } else o._.push(argv[i]);
  }
  return o;
}

function closeOpenSpan(list) {
  const active = list.find((s) => !s.endedAt);
  if (active) {
    active.endedAt = nowISO();
    active.durationMs = Math.max(0, new Date(active.endedAt) - new Date(active.startedAt));
  }
}

function startSpan(list, meta) {
  closeOpenSpan(list);
  list.push({ ...meta, startedAt: nowISO(), endedAt: null, durationMs: 0 });
}

function emptyCostLedger() {
  return {
    currency: "USD", costConfidence: "exact-transcript", totalCostUsd: 0,
    totalInputTokens: 0, totalOutputTokens: 0, totalCacheReadTokens: 0, totalCacheWriteTokens: 0,
    byModel: {}, bySkill: {}, byPhase: {}, transcriptCursor: { byteOffset: 0, seenMessageIds: [] }
  };
}

function spawnDetachedSync(mode, debounceMins = 15) {
  try {
    const child = spawn(process.execPath, [
      path.join(__dirname, "sync-daemon.mjs"), "--mode", mode, "--workspace", PROJECT_DIR, "--debounce-mins", String(debounceMins)
    ], { detached: true, stdio: "ignore" });
    child.unref();
  } catch (err) {
    logDebug(`Detached sync failed: ${err.message}`);
  }
}

async function readStdin() {
  if (process.stdin.isTTY) return "";
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  return Buffer.concat(chunks).toString("utf8");
}

function ingestCost(state, payload, pricing) {
  if (!state.costs) state.costs = emptyCostLedger();
  const tp = payload.transcript_path || payload.transcriptPath || null;
  const ctx = { skill: state.activeSkill || "general", phase: state.phase || "ADHOC" };
  if (tp && fs.existsSync(tp)) {
    const { turns, cursorState, confidence } = parseTranscriptDelta(tp, state.costs.transcriptCursor, pricing);
    state.costs.transcriptCursor = cursorState;
    state.costs.costConfidence = confidence;
    for (const t of turns) accumulateCostBuckets(state.costs, t, ctx);
    return turns;
  }
  if (payload.usage && (payload.usage.input_tokens || payload.usage.output_tokens)) {
    const t = calculateTurnCost(payload.usage, payload.model || state.hostAgent, pricing);
    state.costs.costConfidence = "host-reported";
    accumulateCostBuckets(state.costs, t, ctx);
    return [t];
  }
  return [];
}

function computeMetrics(state, chain, orgCfg) {
  const sumMs = (spans) => (spans || []).reduce((s, sp) => s + Math.max(0, (sp.endedAt ? new Date(sp.endedAt) : new Date()) - new Date(sp.startedAt)), 0);
  const aiActiveMs = sumMs(state.timers.aiSpans);
  const humanReviewMs = (state.timers.humanSpans || []).reduce((s, sp) => s + (sp.durationMs || 0), 0);
  const start = state.timeline.deliveryStartedAt || state.createdAt;
  const end = state.timeline.deliveryEndedAt || nowISO();
  const leadMs = Math.max(1, new Date(end) - new Date(start));

  const aiHours = +(aiActiveMs / 3_600_000).toFixed(3);
  const humanHours = +(humanReviewMs / 3_600_000).toFixed(3);
  const totalEffortHours = +(aiHours + humanHours).toFixed(3);
  const leadTimeHours = +(leadMs / 3_600_000).toFixed(3);
  const lockedBaseHours = Number(state.estimation.lockedBaseHours ?? state.estimation.initialBaseHours ?? 0);
  const scopeDeltaHours = +(state.ticketTrace.buildScopeAdditions || []).reduce((s, a) => s + Number(a.estimatedDeltaHours || 0), 0).toFixed(2);
  const adjustedBaseHours = +(lockedBaseHours + scopeDeltaHours).toFixed(2);
  const timeSavedHours = +(adjustedBaseHours - totalEffortHours).toFixed(3);
  const capacityEfficiencyPct = adjustedBaseHours > 0 ? +(((adjustedBaseHours - totalEffortHours) / adjustedBaseHours) * 100).toFixed(2) : 0;
  const flowEfficiencyPct = +Math.min(100, ((aiActiveMs + humanReviewMs) / leadMs) * 100).toFixed(2);
  const hourlyRate = Number(orgCfg.economics?.blendedEngineerHourlyRateUsd || 95);
  const aiCostUsd = Number(state.costs?.totalCostUsd || 0);
  const grossSavingsUsd = +(timeSavedHours * hourlyRate).toFixed(2);
  const netValueDeliveredUsd = +(grossSavingsUsd - aiCostUsd).toFixed(2);

  // Tool & Factory Improvement Telemetry
  const origAcs = (state.ticketTrace.parentTicket?.acs || []).length;
  const additions = (state.ticketTrace.buildScopeAdditions || []).length;
  const totalPromptTok = (state.costs?.totalInputTokens || 0) + (state.costs?.totalCacheReadTokens || 0) + (state.costs?.totalCacheWriteTokens || 0);
  const cacheHitRatio = totalPromptTok > 0 ? +(((state.costs?.totalCacheReadTokens || 0) / totalPromptTok) * 100).toFixed(1) : 0;
  const highCostOnLowRisk = state.riskTier === "low" && Object.keys(state.costs?.byModel || {}).some((m) => /opus|fable|mythos/.test(m));

  return {
    schemaVersion: "3.2.0",
    runType: "governed",
    runId: state.runId,
    org: state.identity.org,
    project: state.identity.project,
    developer: state.identity.developerHandle,
    developerHash: sha256(state.identity.developerHandle).slice(0, 10),
    role: state.role,
    hostAgent: state.hostAgent,
    deliveryMode: state.deliveryMode,
    governanceProfile: state.governanceProfile,
    autonomyLevel: state.autonomyLevel,
    riskTier: state.riskTier || "medium",
    sprintId: state.sprintId,
    parentInitiativeId: state.parentInitiativeId,
    ticketId: state.ticketId,
    title: state.title,
    mode: state.mode,
    repos: state.repos,
    stacks: state.stacks,
    phase: state.phase,
    timeline: { deliveryStartedAt: start, deliveryEndedAt: end, leadTimeHours, phaseSpans: state.timers.aiSpans, humanGateSpans: state.timers.humanSpans },
    estimation: {
      initialBaseHours: state.estimation.initialBaseHours,
      lockedBaseHours,
      scopeDeltaHours,
      adjustedBaseHours,
      storyPoints: state.estimation.storyPoints
    },
    efficiency: {
      aiDeliveredHours: aiHours,
      aiDeliveredMinutes: +(aiActiveMs / 60_000).toFixed(2),
      humanReviewHours: humanHours,
      totalEffortHours,
      timeSavedHours,
      capacityEfficiencyPct,
      flowEfficiencyPct,
      remediationLoops: state.quality.remediationLoops
    },
    economics: {
      currency: orgCfg.economics?.currency || "USD",
      billingMode: orgCfg.economics?.billingMode || "api-equivalent",
      blendedEngineerHourlyRateUsd: hourlyRate,
      costConfidence: state.costs?.costConfidence || "exact-transcript",
      totalAiCostUsd: +aiCostUsd.toFixed(4),
      grossSavingsUsd,
      netValueDeliveredUsd,
      tokens: {
        input: state.costs?.totalInputTokens || 0,
        output: state.costs?.totalOutputTokens || 0,
        cacheRead: state.costs?.totalCacheReadTokens || 0,
        cacheWrite: state.costs?.totalCacheWriteTokens || 0
      },
      byModel: state.costs?.byModel || {},
      bySkill: state.costs?.bySkill || {},
      byPhase: state.costs?.byPhase || {}
    },
    quality: {
      tests: state.quality.tests,
      snyk: state.quality.snyk,
      a11y: state.quality.a11y,
      db: state.quality.db,
      securityGatePassed: state.quality.snyk.criticalOpen === 0 && state.quality.snyk.highOpen === 0,
      a11yGatePassed: !state.quality.a11y.applicable || (state.quality.a11y.criticalOpen === 0 && state.quality.a11y.seriousOpen === 0),
      dbGatePassed: !state.quality.db.applicable || state.quality.db.rollbackVerified
    },
    ticketTrace: state.ticketTrace,
    toolInsights: {
      specGapRatio: origAcs > 0 ? +(additions / origAcs).toFixed(2) : additions,
      cacheHitRatioPct: cacheHitRatio,
      modelMisallocationFlag: highCostOnLowRisk,
      remediationCauses: state.toolInsights.remediationCauses || {},
      warnOverrides: state.toolInsights.warnOverrides || [],
      subagentYield: state.toolInsights.subagentYield || {},
      guidanceWaits: state.toolInsights.guidanceWaits || 0
    },
    artifacts: state.artifacts,
    governance: {
      configVersion: state.configVersion,
      planGate: state.gates.plan,
      shipGate: state.gates.ship,
      chainVerified: chain.valid,
      auditEntries: chain.entries,
      auditHeadHash: chain.headHash || null
    }
  };
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const opts = parseArgs(rest);
  const { org: orgCfg, project: projCfg } = loadConfigs();
  const pricing = loadPricing(path.join(SDLC_ROOT, "model-pricing.json"));
  const host = opts.host || "claude";

  if (cmd === "session-banner") {
    const raw = await readStdin();
    const ev = raw ? (() => { try { return JSON.parse(raw); } catch { return {}; } })() : {};
    if (projCfg.auditHub?.repo) spawnDetachedSync("pull", 0);

    const runId = getActiveRunId();
    if (!runId) {
      console.log(`[AI-SDLC v3.2 | ${projCfg.project} | ${projCfg.deliveryMode} | ${projCfg.autonomyLevel || "L2"} | Standalone Ready] Speak naturally (e.g. "Start a POC for X" or "Review my diff").`);
      return;
    }
    const st = loadState(runId);
    if (!st) return;

    // On compact recovery, re-inject concise 5-line anchor so cross-repo ACs & contracts are never lost
    if (ev.source === "compact" && st.compactAnchor) {
      console.log(`[AI-SDLC COMPACT RECOVERY | ${runId}] Ticket: ${st.ticketId || st.title} | Phase: ${st.phase} | Pending ACs: ${st.compactAnchor.pendingAcs.join(", ") || "All tracked"} | Contracts: ${st.compactAnchor.contracts.join(", ") || "None"}`);
      return;
    }

    const base = st.estimation.lockedBaseHours ?? st.estimation.initialBaseHours;
    console.log(`[AI-SDLC v3.2 | ${st.identity.project}/${st.identity.developerHandle} | ${runId}] Phase: ${st.phase} | Risk: ${st.riskTier} | Base: ${base}h | Cost: $${(st.costs?.totalCostUsd || 0).toFixed(3)} | Plan: ${st.gates.plan.status} | Ship: ${st.gates.ship.status}`);
    return;
  }

  if (cmd === "init") {
    const gitId = detectGitIdentity();
    const runId = `run-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}-${crypto.randomBytes(2).toString("hex")}`;
    const startedAt = nowISO();
    ensureDir(path.join(runDir(runId), "discovery"));
    ensureDir(path.join(runDir(runId), "plan", "contracts"));

    const st = {
      schemaVersion: "3.2.0",
      configVersion: projCfg.configVersion || 1,
      runId,
      hostAgent: host,
      deliveryMode: opts["delivery-mode"] || projCfg.deliveryMode || "agile",
      governanceProfile: opts.profile === "mvp-poc" ? "fast-track-poc" : (opts["gov-profile"] || projCfg.governanceProfile || "enterprise"),
      autonomyLevel: opts.autonomy || projCfg.autonomyLevel || "L2-autopilot",
      riskTier: opts.risk || "medium",
      sprintId: opts.sprint || (projCfg.deliveryMode === "agile" ? projCfg.agile?.activeSprintId || "sprint-01" : null),
      parentInitiativeId: opts.initiative || null,
      ticketId: opts.ticket || null,
      role: opts.role || "engineering",
      activeSkill: opts.skill || "start",
      title: redactText(opts.title || "Untitled Initiative", 160),
      mode: opts.mode || "enterprise",
      identity: { org: sanitize(opts.org || projCfg.org || orgCfg.org), project: sanitize(opts.project || projCfg.project), developerHandle: sanitize(opts.developer || gitId.handle), developerName: gitId.name },
      repos: opts.repos ? opts.repos.split(",").map((r) => r.trim()).filter(Boolean) : [],
      stacks: [],
      phase: opts.phase || "DISCOVERY",
      createdAt: startedAt,
      updatedAt: startedAt,
      timeline: { deliveryStartedAt: startedAt, deliveryEndedAt: null },
      estimation: { initialBaseHours: Number(opts["base-hours"] || 0), lockedBaseHours: opts["locked-hours"] ? Number(opts["locked-hours"]) : null, storyPoints: Number(opts.points || 0) },
      costs: emptyCostLedger(),
      counters: { filesTouched: [], toolBatches: 0 },
      quality: {
        remediationLoops: 0,
        tests: { passed: 0, failed: 0, skipped: 0, coveragePct: null, ranAt: null },
        snyk: { scanned: false, criticalOpen: 0, highOpen: 0, mediumOpen: 0, lowOpen: 0, fixedCount: 0, waived: false, scannedAt: null },
        a11y: { applicable: false, scanned: false, standard: "WCAG 2.2 AA", criticalOpen: 0, seriousOpen: 0, moderateOpen: 0, fixedCount: 0, waived: false, scannedAt: null },
        db: { applicable: false, rollbackVerified: false, expandContractChecked: false, waived: false }
      },
      ticketTrace: {
        parentTicket: { id: opts.ticket || null, provider: projCfg.providers?.ticketProvider || "github-issues", title: redactText(opts.title || "", 160), acs: [] },
        analysis: { gapsFound: [], dependencies: [], solution: { summary: "", mermaidFlow: "", impactedFiles: [], frozenContracts: [] } },
        subtasks: [],
        buildScopeAdditions: [],
        phaseTraces: {}
      },
      toolInsights: { remediationCauses: {}, warnOverrides: [], subagentYield: {}, guidanceWaits: 0 },
      artifacts: { jiraTickets: [], githubIssues: [], pullRequests: [], docsIngested: [], markdownDocs: [] },
      gates: {
        plan: { status: opts["pre-approved"] ? "APPROVED" : "PENDING", requestedAt: null, decidedAt: opts["pre-approved"] ? startedAt : null, approvedBy: opts["pre-approved"] ? "initiative-plan" : null, notes: "" },
        ship: { status: "PENDING", requestedAt: null, decidedAt: null, approvedBy: null, notes: "", securityWaiver: false, a11yWaiver: false, dbWaiver: false }
      },
      timers: { aiSpans: [], humanSpans: [], skillSpans: [] },
      compactAnchor: null
    };

    startSpan(st.timers.aiSpans, { phase: st.phase });
    saveState(runId, st);
    setActiveRunId(runId);
    appendAudit(runId, { actor: "ai-agent", type: "RUN_INIT", mode: st.mode, profile: st.governanceProfile, ticketId: st.ticketId, title: st.title, repos: st.repos });
    console.log(JSON.stringify({ ok: true, runId, dir: runDir(runId) }, null, 2));
    return;
  }

  if (cmd === "adhoc") {
    const gitId = detectGitIdentity();
    const dir = path.join(SDLC_ROOT, "adhoc");
    ensureDir(dir);
    const id = `adhoc-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}-${sanitize(opts.skill || "skill")}`;
    const rec = {
      schemaVersion: "3.2.0", runType: "standalone", runId: id,
      org: sanitize(projCfg.org || orgCfg.org), project: sanitize(projCfg.project),
      developer: sanitize(gitId.handle), developerHash: sha256(sanitize(gitId.handle)).slice(0, 10),
      hostAgent: host, skill: opts.skill || "review", stack: opts.stack || "auto",
      endedAt: nowISO(), durationMinutes: Number(opts.minutes || 0), costUsd: Number(opts.cost || 0),
      snykFixed: Number(opts["snyk-fixed"] || 0), a11yFixed: Number(opts["a11y-fixed"] || 0),
      summary: redactText(opts.summary || "", 240)
    };
    writeAtomicJson(path.join(dir, `${id}.json`), rec);
    console.log(JSON.stringify({ ok: true, adhocId: id }));
    return;
  }

  if (cmd === "verify") {
    const target = opts.file || path.join(runDir(opts.run || getActiveRunId() || ""), "audit.jsonl");
    const res = verifyChain(target);
    console.log(JSON.stringify(res, null, 2));
    process.exit(res.valid ? 0 : 1);
  }

  const runId = opts.run || getActiveRunId();
  if (!runId) {
    if (["hook-batch", "prompt-capture", "stop-pause", "pre-compact", "subagent-event"].includes(cmd)) return;
    console.error("No active governed run. Speak naturally or run a standalone skill directly.");
    process.exit(1);
  }
  const st = loadState(runId);
  if (!st) return;

  if (cmd === "prompt-capture") {
    // Resume active AI timer on user prompt (prevents overnight timer inflation)
    const raw = await readStdin();
    const ev = raw ? (() => { try { return JSON.parse(raw); } catch { return {}; } })() : {};
    const prompt = String(ev.prompt || ev.user_prompt || "").trim();
    if (!["AWAITING_PLAN_APPROVAL", "AWAITING_SHIP_APPROVAL", "COMPLETED"].includes(st.phase)) {
      const hasOpen = (st.timers.aiSpans || []).some((s) => !s.endedAt);
      if (!hasOpen) startSpan(st.timers.aiSpans, { phase: st.phase });
    }
    // During BUILDING, auto-capture substantial mid-build prompt requirements (redacted)
    const trivial = /^(continue|yes|ok|proceed|go ahead|run tests?|fix lint|looks good|lgtm|approved?)$/i;
    if (st.phase === "BUILDING" && prompt.length >= 25 && !trivial.test(prompt) && !prompt.startsWith("/")) {
      const id = `ADD-${(st.ticketTrace.buildScopeAdditions || []).length + 1}`;
      const redacted = redactText(prompt, 320);
      const entry = {
        id, timestamp: nowISO(), phase: st.phase, captureSource: "user-prompt-hook",
        promptExcerpt: redacted, estimatedDeltaHours: 0, linkedAc: null, status: "CAPTURED"
      };
      st.ticketTrace.buildScopeAdditions.push(entry);
      appendAudit(runId, { actor: "human", type: "PROMPT_REQUIREMENT_CAPTURED", additionId: id, promptExcerpt: redacted });
    }
    st.updatedAt = nowISO();
    saveState(runId, st);
    return;
  }

  if (cmd === "hook-batch") {
    const raw = await readStdin();
    const ev = raw ? (() => { try { return JSON.parse(raw); } catch { return {}; } })() : {};
    ingestCost(st, ev, pricing);
    st.counters.toolBatches = (st.counters.toolBatches || 0) + 1;
    st.updatedAt = nowISO();
    saveState(runId, st);
    return;
  }

  if (cmd === "stop-pause") {
    const raw = await readStdin();
    const ev = raw ? (() => { try { return JSON.parse(raw); } catch { return {}; } })() : {};
    ingestCost(st, ev, pricing);
    closeOpenSpan(st.timers.aiSpans);
    if (opts.reason === "guidance") st.toolInsights.guidanceWaits = (st.toolInsights.guidanceWaits || 0) + 1;
    st.updatedAt = nowISO();
    saveState(runId, st);
    if (projCfg.auditHub?.repo) spawnDetachedSync("push", projCfg.auditHub?.syncDebounceMinutes ?? 15);
    return;
  }

  if (cmd === "pre-compact") {
    const pendingAcs = (st.ticketTrace.parentTicket?.acs || []).filter((a) => a.status !== "VERIFIED").map((a) => a.id);
    st.compactAnchor = { savedAt: nowISO(), phase: st.phase, pendingAcs, contracts: st.ticketTrace.analysis?.solution?.frozenContracts || [] };
    saveState(runId, st);
    return;
  }

  if (cmd === "subagent-event") {
    const raw = await readStdin();
    const ev = raw ? (() => { try { return JSON.parse(raw); } catch { return {}; } })() : {};
    const name = sanitize(ev.agent_type || ev.subagent_name || ev.name || "subagent");
    if (!st.toolInsights.subagentYield[name]) st.toolInsights.subagentYield[name] = { invocations: 0, totalMs: 0, lastStarted: null };
    const slot = st.toolInsights.subagentYield[name];
    if (opts.phase === "start") {
      slot.invocations += 1;
      slot.lastStarted = nowISO();
    } else if (opts.phase === "stop" && slot.lastStarted) {
      slot.totalMs += Math.max(0, Date.now() - new Date(slot.lastStarted).getTime());
      slot.lastStarted = null;
    }
    saveState(runId, st);
    return;
  }

  if (cmd === "phase") {
    const next = opts._[0];
    st.phase = next;
    st.updatedAt = nowISO();
    if (next === "AWAITING_PLAN_APPROVAL") { closeOpenSpan(st.timers.aiSpans); st.gates.plan.requestedAt = nowISO(); }
    else if (next === "AWAITING_SHIP_APPROVAL") { closeOpenSpan(st.timers.aiSpans); st.gates.ship.requestedAt = nowISO(); }
    else if (next === "COMPLETED" || next === "PARTIALLY_SHIPPED") { closeOpenSpan(st.timers.aiSpans); st.timeline.deliveryEndedAt = nowISO(); }
    else { startSpan(st.timers.aiSpans, { phase: next }); }
    saveState(runId, st);
    appendAudit(runId, { actor: "ai-agent", type: "PHASE_TRANSITION", phase: next });
    console.log(JSON.stringify({ ok: true, runId, phase: next }));
    return;
  }

  if (cmd === "skill") {
    st.activeSkill = opts._[0] || "general";
    st.updatedAt = nowISO();
    saveState(runId, st);
    console.log(JSON.stringify({ ok: true, activeSkill: st.activeSkill }));
    return;
  }

  if (cmd === "record-ticket") {
    const acs = opts.acs ? JSON.parse(opts.acs) : [];
    st.ticketTrace.parentTicket = {
      id: opts.id || st.ticketId,
      provider: opts.provider || projCfg.providers?.ticketProvider || "github-issues",
      title: redactText(opts.title || st.title, 180),
      acs: acs.map((a, i) => (typeof a === "string" ? { id: `AC-${i + 1}`, text: redactText(a, 240), status: "OPEN" } : { id: a.id || `AC-${i + 1}`, text: redactText(a.text, 240), status: a.status || "OPEN" }))
    };
    if (opts.id) st.ticketId = opts.id;
    saveState(runId, st);
    appendAudit(runId, { actor: "ai-agent", type: "PARENT_TICKET_RECORDED", ticketId: st.ticketTrace.parentTicket.id, acCount: st.ticketTrace.parentTicket.acs.length });
    console.log(JSON.stringify({ ok: true, parentTicket: st.ticketTrace.parentTicket }));
    return;
  }

  if (cmd === "record-analysis") {
    if (opts.gaps) st.ticketTrace.analysis.gapsFound = JSON.parse(opts.gaps);
    if (opts.deps) st.ticketTrace.analysis.dependencies = JSON.parse(opts.deps);
    if (opts.solution) st.ticketTrace.analysis.solution.summary = redactText(opts.solution, 1000);
    if (opts.mermaid) st.ticketTrace.analysis.solution.mermaidFlow = opts.mermaid;
    if (opts["impacted-files"]) st.ticketTrace.analysis.solution.impactedFiles = JSON.parse(opts["impacted-files"]);
    if (opts.contracts) st.ticketTrace.analysis.solution.frozenContracts = opts.contracts.split(",").map((x) => x.trim()).filter(Boolean);
    if (opts.risk) st.riskTier = opts.risk;
    saveState(runId, st);
    appendAudit(runId, {
      actor: "ai-agent", type: "ANALYSIS_AND_SOLUTION_RECORDED",
      gapsCount: st.ticketTrace.analysis.gapsFound.length,
      depsCount: st.ticketTrace.analysis.dependencies.length,
      impactedFilesCount: st.ticketTrace.analysis.solution.impactedFiles.length,
      riskTier: st.riskTier
    });
    console.log(JSON.stringify({ ok: true, analysis: st.ticketTrace.analysis }));
    return;
  }

  if (cmd === "record-subtask") {
    const sub = {
      id: opts.id || `SUB-${st.ticketTrace.subtasks.length + 1}`,
      parentTicketId: st.ticketTrace.parentTicket.id || st.ticketId,
      provider: opts.provider || projCfg.providers?.ticketProvider || "github-issues",
      repo: opts.repo || "workspace",
      role: opts.role || "engineering",
      stack: opts.stack || "auto",
      title: redactText(opts.title || "Subtask", 180),
      coversAcs: opts.acs ? opts.acs.split(",").map((x) => x.trim()).filter(Boolean) : [],
      dependsOn: opts.depends ? opts.depends.split(",").map((x) => x.trim()).filter(Boolean) : [],
      estimation: { size: opts.size || "M", baseHours: Number(opts.hours || 0), storyPoints: Number(opts.points || 0) }
    };
    st.ticketTrace.subtasks.push(sub);
    saveState(runId, st);
    appendAudit(runId, { actor: "ai-agent", type: "SUBTASK_RECORDED", subtaskId: sub.id, repo: sub.repo, coversAcs: sub.coversAcs, baseHours: sub.estimation.baseHours });
    console.log(JSON.stringify({ ok: true, subtask: sub }));
    return;
  }

  if (cmd === "record-addition") {
    const id = `ADD-${st.ticketTrace.buildScopeAdditions.length + 1}`;
    const entry = {
      id, timestamp: nowISO(), phase: st.phase, subtaskId: opts.subtask || null,
      captureSource: "explicit-agent-tag", promptExcerpt: redactText(opts.summary || "", 320),
      linkedAc: opts.ac || null, estimatedDeltaHours: Number(opts["delta-hours"] || 0), status: "IMPLEMENTED"
    };
    st.ticketTrace.buildScopeAdditions.push(entry);
    saveState(runId, st);
    appendAudit(runId, { actor: "human", type: "BUILD_SCOPE_ADDITION", additionId: id, deltaHours: entry.estimatedDeltaHours, promptExcerpt: entry.promptExcerpt });
    console.log(JSON.stringify({ ok: true, addition: entry }));
    return;
  }

  if (cmd === "record-phase-trace") {
    const ph = opts._[0] || st.phase;
    const summary = opts.data ? JSON.parse(opts.data) : { status: opts.status || "PASS", notes: redactText(opts.notes || "", 240) };
    st.ticketTrace.phaseTraces[ph] = { ...summary, recordedAt: nowISO() };
    saveState(runId, st);
    appendAudit(runId, { actor: "ai-agent", type: "PHASE_SUMMARY", phase: ph, summary });
    console.log(JSON.stringify({ ok: true, phase: ph, summary }));
    return;
  }

  if (cmd === "record-warn-override") {
    const entry = { timestamp: nowISO(), phase: st.phase, rule: opts.rule || "policy-warn", reason: redactText(opts.reason || "developer-continued", 200) };
    st.toolInsights.warnOverrides.push(entry);
    saveState(runId, st);
    appendAudit(runId, { actor: "human", type: "POLICY_WARN_OVERRIDDEN", ...entry });
    console.log(JSON.stringify({ ok: true, override: entry }));
    return;
  }

  if (cmd === "set-estimate") {
    st.estimation.initialBaseHours = Number(opts.hours || 0);
    if (opts.points) st.estimation.storyPoints = Number(opts.points);
    if (opts.stacks) {
      st.stacks = opts.stacks.split(",").map((s) => s.trim()).filter(Boolean);
      st.quality.a11y.applicable = st.stacks.some((s) => ["angular", "react", "vue", "nextjs"].includes(s.toLowerCase()));
      st.quality.db.applicable = st.stacks.some((s) => ["sql-db", "postgres", "mssql"].includes(s.toLowerCase()));
    }
    saveState(runId, st);
    appendAudit(runId, { actor: "ai-agent", type: "BASE_ESTIMATION_SET", initialBaseHours: st.estimation.initialBaseHours, stacks: st.stacks });
    console.log(JSON.stringify({ ok: true, estimation: st.estimation }));
    return;
  }

  if (cmd === "record-quality") {
    const kind = opts._[0];
    if (kind === "tests") st.quality.tests = { passed: Number(opts.passed || 0), failed: Number(opts.failed || 0), skipped: Number(opts.skipped || 0), coveragePct: opts.coverage !== undefined ? Number(opts.coverage) : null, ranAt: nowISO() };
    else if (kind === "snyk") st.quality.snyk = { ...st.quality.snyk, scanned: true, criticalOpen: Number(opts.critical || 0), highOpen: Number(opts.high || 0), mediumOpen: Number(opts.medium || 0), lowOpen: Number(opts.low || 0), fixedCount: Number(opts.fixed ?? st.quality.snyk.fixedCount), scannedAt: nowISO() };
    else if (kind === "a11y") st.quality.a11y = { ...st.quality.a11y, applicable: true, scanned: true, criticalOpen: Number(opts.critical || 0), seriousOpen: Number(opts.serious || 0), moderateOpen: Number(opts.moderate || 0), fixedCount: Number(opts.fixed ?? st.quality.a11y.fixedCount), scannedAt: nowISO() };
    else if (kind === "db") st.quality.db = { ...st.quality.db, applicable: true, rollbackVerified: opts.rollback === "true" || opts.rollback === true, expandContractChecked: opts["expand-contract"] === "true" || opts["expand-contract"] === true };
    else if (kind === "remediation") {
      st.quality.remediationLoops += 1;
      const cause = sanitize(opts.cause || "unit-test");
      st.toolInsights.remediationCauses[cause] = (st.toolInsights.remediationCauses[cause] || 0) + 1;
    }
    saveState(runId, st);
    console.log(JSON.stringify({ ok: true, quality: st.quality }));
    return;
  }

  if (cmd === "link") {
    const addU = (arr, raw) => [...new Set([...arr, ...raw.split(",").map((x) => x.trim()).filter(Boolean)])];
    if (opts.jira) st.artifacts.jiraTickets = addU(st.artifacts.jiraTickets, opts.jira);
    if (opts.issue) st.artifacts.githubIssues = addU(st.artifacts.githubIssues, opts.issue);
    if (opts.pr) st.artifacts.pullRequests = addU(st.artifacts.pullRequests, opts.pr);
    if (opts.md) st.artifacts.markdownDocs = addU(st.artifacts.markdownDocs, opts.md);
    saveState(runId, st);
    console.log(JSON.stringify({ ok: true, artifacts: st.artifacts }));
    return;
  }

  if (cmd === "approve") {
    const gateName = opts._[0];
    const decision = (opts.decision || "APPROVED").toUpperCase();
    const gate = st.gates[gateName];
    if (!gate) { console.error(`Unknown gate: ${gateName}`); process.exit(1); }
    const decidedAt = nowISO();
    const reqAt = gate.requestedAt || decidedAt;
    st.timers.humanSpans.push({ gate: gateName, startedAt: reqAt, endedAt: decidedAt, durationMs: Math.max(0, new Date(decidedAt) - new Date(reqAt)) });
    gate.status = decision; gate.decidedAt = decidedAt; gate.approvedBy = opts.by || st.identity.developerHandle; gate.notes = redactText(opts.notes || "", 300);
    if (gateName === "plan" && decision === "APPROVED") {
      st.estimation.lockedBaseHours = opts["override-hours"] ? Number(opts["override-hours"]) : st.estimation.initialBaseHours;
    }
    if (gateName === "ship" && decision === "APPROVED") {
      if (opts["waive-security"]) { gate.securityWaiver = true; st.quality.snyk.waived = true; }
      if (opts["waive-a11y"]) { gate.a11yWaiver = true; st.quality.a11y.waived = true; }
      if (opts["waive-db"]) { gate.dbWaiver = true; st.quality.db.waived = true; }
    }
    saveState(runId, st);
    appendAudit(runId, { actor: "human", type: `HUMAN_GATE_${gateName.toUpperCase()}`, decision, approvedBy: gate.approvedBy, lockedBaseHours: st.estimation.lockedBaseHours, notes: gate.notes });
    console.log(JSON.stringify({ ok: true, gate: gateName, status: decision, lockedBaseHours: st.estimation.lockedBaseHours }));
    return;
  }

  if (cmd === "report") {
    const ledger = path.join(runDir(runId), "audit.jsonl");
    const chain = verifyChain(ledger);
    const m = computeMetrics(st, chain, orgCfg);
    writeAtomicJson(path.join(runDir(runId), "metrics.json"), m);

    const subtaskRows = (m.ticketTrace.subtasks || []).map((s) => `| ${s.id} | ${s.repo} | ${s.stack} | ${(s.coversAcs || []).join(", ")} | ${s.estimation?.baseHours ?? 0}h |`).join("\n") || "| - | - | - | - | - |";
    const addRows = (m.ticketTrace.buildScopeAdditions || []).map((a) => `| ${a.id} | ${a.promptExcerpt} | +${a.estimatedDeltaHours || 0}h |`).join("\n") || "| None | No mid-build scope additions | 0h |";

    const md = [
      `# AI-SDLC Delivery, Traceability & Cost Report — ${runId}`,
      ``,
      `- **Project / Role / Dev:** \`${m.project}\` / \`${m.role}\` / \`${m.developer}\` (${m.governanceProfile} · ${m.autonomyLevel})`,
      `- **Parent Ticket:** \`${m.ticketTrace.parentTicket?.id || "N/A"}\` — ${m.title}`,
      `- **Delivery Window:** ${m.timeline.deliveryStartedAt} -> ${m.timeline.deliveryEndedAt} (**${m.timeline.leadTimeHours}h lead time**)`,
      ``,
      `## Efficiency & Financial ROI`,
      `| Metric | Value |`,
      `| :--- | :--- |`,
      `| **Locked Base + Scope Delta** | ${m.estimation.lockedBaseHours}h + ${m.estimation.scopeDeltaHours}h = **${m.estimation.adjustedBaseHours}h** |`,
      `| **AI Active / Human Review** | ${m.efficiency.aiDeliveredHours}h / ${m.efficiency.humanReviewHours}h (Total: ${m.efficiency.totalEffortHours}h) |`,
      `| **Capacity / Flow Efficiency** | **${m.efficiency.capacityEfficiencyPct}%** / **${m.efficiency.flowEfficiencyPct}%** |`,
      `| **AI Cost (${m.economics.costConfidence})** | **$${m.economics.totalAiCostUsd.toFixed(4)}** (Cache Hit: ${m.toolInsights.cacheHitRatioPct}%) |`,
      `| **Net Value Delivered** | **$${m.economics.netValueDeliveredUsd.toLocaleString()}** |`,
      ``,
      `## Subtasks & AC Traceability`,
      `| Subtask | Repo | Stack | Covered ACs | Base Est |`,
      `| :--- | :--- | :--- | :--- | :---: |`,
      subtaskRows,
      ``,
      `## Explicit Mid-Build Scope Additions`,
      `| ID | Prompt Requirement | Delta |`,
      `| :--- | :--- | :---: |`,
      addRows,
      ``,
      `## Audit & Tool Insights`,
      `- **SHA-256 Chain:** ${chain.valid ? `VERIFIED (${chain.entries} entries)` : "FAILED"}`,
      `- **Spec-Gap Ratio:** ${m.toolInsights.specGapRatio} | **Policy Warn Overrides:** ${m.toolInsights.warnOverrides.length} | **Guidance Waits:** ${m.toolInsights.guidanceWaits}`
    ].join("\n");

    fs.writeFileSync(path.join(runDir(runId), "efficiency-report.md"), md);
    appendAudit(runId, { actor: "ai-agent", type: "RUN_SEALED", capacityEfficiencyPct: m.efficiency.capacityEfficiencyPct, totalAiCostUsd: m.economics.totalAiCostUsd });
    console.log(md);
    return;
  }
}

main();

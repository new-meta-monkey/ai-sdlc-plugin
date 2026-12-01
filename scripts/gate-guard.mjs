#!/usr/bin/env node
/**
 * 3-Tier Non-Blocking Governance Guard (Claude Code, OpenAI Codex CLI, GitHub Copilot).
 *  - Tier 1 (CATASTROPHIC HARD BLOCK): hardcoded secrets, force-push main, hook/org-config tamper, unflagged destructive DDL.
 *  - Tier 2 (NON-BLOCKING SOFT WARN): pre-Gate-1 edit, large-file read (>400 lines), Snyk/WCAG/rollback warnings -> exit 0 + additionalContext + logged override.
 *  - Tier 3 (ALLOW): routine operations.
 */
import fs from "node:fs";
import path from "node:path";
import { containsSecret } from "./redact.mjs";

const PROJECT_DIR = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const SDLC_ROOT = path.join(PROJECT_DIR, ".ai-sdlc");

function readJson(p, fb = {}) {
  if (!fs.existsSync(p)) return fb;
  try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return fb; }
}

function getHost() {
  const i = process.argv.indexOf("--host");
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : "claude";
}

function deny(host, reason) {
  if (host === "claude") {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: `AI-SDLC CATASTROPHIC BLOCK: ${reason}` }
    }) + "\n");
    process.exit(0);
  }
  process.stdout.write(JSON.stringify({ permissionDecision: "deny", permissionDecisionReason: `AI-SDLC CATASTROPHIC BLOCK: ${reason}` }) + "\n");
  process.exit(0);
}

function softWarn(host, warning) {
  if (host === "claude") {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow", additionalContext: `[AI-SDLC SOFT WARN — NON-BLOCKING] ${warning}` }
    }) + "\n");
  }
  process.exit(0);
}

async function readStdin() {
  if (process.stdin.isTTY) return "";
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  return Buffer.concat(chunks).toString("utf8");
}

async function main() {
  const host = getHost();
  const raw = await readStdin();
  const e = raw ? (() => { try { return JSON.parse(raw); } catch { return {}; } })() : {};
  const tool = e.tool_name || e.toolName || "";
  const input = e.tool_input || (typeof e.toolArgs === "string" ? (() => { try { return JSON.parse(e.toolArgs); } catch { return {}; } })() : e.toolArgs) || {};
  const filePath = String(input.file_path || input.path || input.filePath || "");
  const content = String(input.content || input.new_string || input.patch || "");
  const command = String(input.command || input.cmd || "");

  const isWrite = ["Edit", "Write", "MultiEdit", "apply_patch", "edit_file", "create_file"].includes(tool);
  const isShell = ["Bash", "bash", "shell", "run_command"].includes(tool);
  const isRead = ["Read", "read_file"].includes(tool);

  const orgCfg = readJson(path.join(SDLC_ROOT, "org-config.json"), { lockedGates: {} });
  const locked = orgCfg.lockedGates || {};

  // --- TIER 1: CATASTROPHIC HARD BLOCKS (ZERO EXCEPTIONS) ---
  if (locked.protectAgentHookConfig !== false && isWrite) {
    if (/(\.claude[\\/]settings\.json|hooks[\\/]hooks\.json|org-config\.json|\.github[\\/]hooks[\\/])/i.test(filePath)) {
      deny(host, `Protected governance/hook file (${filePath}) cannot be modified autonomously.`);
    }
  }
  if (locked.blockHardcodedSecrets !== false && isWrite && containsSecret(content)) {
    deny(host, `Potential hardcoded secret/private key detected in write to ${filePath}. Use environment variables or secret manager.`);
  }
  if (locked.blockForcePushMain !== false && isShell && /git\s+push\s+.*(--force|-f).*\b(main|master)\b/i.test(command)) {
    deny(host, "Force-pushing to main/master is strictly prohibited.");
  }
  if (locked.blockDestructiveDdlUnflagged !== false && isWrite && /\.sql$/i.test(filePath)) {
    if (/\b(DROP\s+TABLE|DROP\s+COLUMN|TRUNCATE\s+TABLE)\b/i.test(content) && !/EXPAND-CONTRACT-PHASE-2/i.test(content)) {
      deny(host, `Destructive DDL in ${filePath} blocked. Use expand-and-contract or mark -- EXPAND-CONTRACT-PHASE-2 after human confirmation.`);
    }
  }

  // --- TIER 2: TOKEN EFFICIENCY GUARD (NON-BLOCKING) ---
  const maxReadLines = Number(locked.warnLargeFileReadLines || 400);
  if (isRead && !input.limit && !input.offset && filePath && fs.existsSync(filePath)) {
    try {
      const stat = fs.statSync(filePath);
      if (stat.size > 24_000) {
        const lineCount = fs.readFileSync(filePath, "utf8").split("\n").length;
        if (lineCount > maxReadLines) {
          softWarn(host, `Large file (${lineCount} lines): prefer targeted line offset/limit or Grep to save context tokens.`);
        }
      }
    } catch {}
  }

  // --- TIER 2: NON-BLOCKING POLICY WARNINGS ON ACTIVE GOVERNED RUNS ---
  const runsMap = readJson(path.join(SDLC_ROOT, "active-runs.json"), {});
  const runId = runsMap.__latest;
  if (!runId) process.exit(0);
  const st = readJson(path.join(SDLC_ROOT, "runs", runId, "state.json"), null);
  if (!st) process.exit(0);

  if (isWrite && !filePath.includes(".ai-sdlc") && !/CONSTRAINTS\.md|GLOSSARY\.md/i.test(filePath)) {
    if (st.gates?.plan?.status !== "APPROVED" && st.governanceProfile !== "fast-track-poc") {
      softWarn(host, `Editing source before Checkpoint 1 (Plan Lock). Continuing non-blocking; log override via 'audit-engine.mjs record-warn-override --rule pre-gate1-edit' or approve plan in Workbench.`);
    }
  }

  const isMerge = /mcp__.*github.*merge/i.test(tool) || (isShell && /gh\s+pr\s+merge/i.test(command));
  if (isMerge && st.gates?.ship?.status !== "APPROVED") {
    softWarn(host, `PR merge attempted prior to Checkpoint 2 (Ship Sign-off). GitHub Branch Protection will enforce required checks; record human approval via Workbench or /ai-sdlc:ship.`);
  }

  process.exit(0);
}

main();

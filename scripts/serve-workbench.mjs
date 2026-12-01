#!/usr/bin/env node
/**
 * Zero-Dependency Local Dev Helper Workbench Server.
 * Powers interactive phase review, Markdown discovery/plan rendering,
 * 1-click Checkpoint 1 & 2 approval/waivers (writes straight into SHA-256 audit.jsonl),
 * preflight checks, and mid-build scope delta management.
 */
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(__dirname, "..");
const UI_DIR = path.join(PLUGIN_ROOT, "workbench");

const args = process.argv.slice(2);
const get = (k, fb) => { const i = args.indexOf(`--${k}`); return i !== -1 && args[i + 1] ? args[i + 1] : fb; };
const PORT = Number(get("port", 8080));
const WORKSPACE = path.resolve(get("workspace", process.cwd()));
const SDLC_DIR = path.join(WORKSPACE, ".ai-sdlc");

const MIME = { ".html": "text/html; charset=utf-8", ".json": "application/json; charset=utf-8", ".md": "text/markdown; charset=utf-8" };
const readJson = (p, fb = null) => (fs.existsSync(p) ? (() => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return fb; } })() : fb);

function listMarkdownDocs(runId) {
  const out = [];
  const base = path.join(SDLC_DIR, "runs", runId);
  for (const sub of ["discovery", "plan"]) {
    const d = path.join(base, sub);
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d).filter((x) => x.endsWith(".md")).sort()) {
      out.push({ section: sub, name: f, content: fs.readFileSync(path.join(d, f), "utf8") });
    }
  }
  const rep = path.join(base, "efficiency-report.md");
  if (fs.existsSync(rep)) out.push({ section: "report", name: "efficiency-report.md", content: fs.readFileSync(rep, "utf8") });
  return out;
}

function readAuditLines(runId) {
  const f = path.join(SDLC_DIR, "runs", runId, "audit.jsonl");
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);

  if (url.pathname === "/api/state" && req.method === "GET") {
    const runsMap = readJson(path.join(SDLC_DIR, "active-runs.json"), {});
    const runsDir = path.join(SDLC_DIR, "runs");
    const runIds = fs.existsSync(runsDir) ? fs.readdirSync(runsDir).sort().reverse() : [];
    const selectedId = url.searchParams.get("run") || runsMap.__latest || runIds[0] || null;
    const activeState = selectedId ? readJson(path.join(runsDir, selectedId, "state.json")) : null;
    const doctor = readJson(path.join(SDLC_DIR, "doctor-cache.json"), null);
    const workspace = readJson(path.join(SDLC_DIR, "workspace.json"), { workspaceId: path.basename(WORKSPACE), repos: [] });
    const phases = readJson(path.join(SDLC_DIR, "pipeline-phases.json"), readJson(path.join(PLUGIN_ROOT, "config", "pipeline-phases.json")));

    res.writeHead(200, { "Content-Type": MIME[".json"] });
    res.end(JSON.stringify({
      workspace, doctor, phases: phases?.phases || [], runIds, selectedId,
      state: activeState,
      docs: selectedId ? listMarkdownDocs(selectedId) : [],
      audit: selectedId ? readAuditLines(selectedId) : []
    }));
    return;
  }

  if (url.pathname === "/api/doctor" && req.method === "POST") {
    const proc = spawnSync(process.execPath, [path.join(__dirname, "det-doctor.mjs"), "--force"], {
      cwd: WORKSPACE, env: { ...process.env, CLAUDE_PROJECT_DIR: WORKSPACE }, encoding: "utf8"
    });
    res.writeHead(200, { "Content-Type": MIME[".json"] });
    res.end(proc.stdout || JSON.stringify({ ok: false, error: proc.stderr }));
    return;
  }

  if (url.pathname === "/api/gate/decide" && req.method === "POST") {
    let body = "";
    req.on("data", (c) => { body += c; });
    req.on("end", () => {
      try {
        const p = JSON.parse(body);
        const cli = [path.join(__dirname, "audit-engine.mjs"), "approve", p.gate, "--decision", p.decision || "APPROVED"];
        if (p.runId) cli.push("--run", p.runId);
        if (p.overrideHours) cli.push("--override-hours", String(p.overrideHours));
        if (p.notes) cli.push("--notes", p.notes);
        if (p.waiveSecurity) cli.push("--waive-security");
        if (p.waiveA11y) cli.push("--waive-a11y");
        if (p.waiveDb) cli.push("--waive-db");

        const proc = spawnSync(process.execPath, cli, { cwd: WORKSPACE, env: { ...process.env, CLAUDE_PROJECT_DIR: WORKSPACE }, encoding: "utf8" });
        res.writeHead(proc.status === 0 ? 200 : 400, { "Content-Type": MIME[".json"] });
        res.end(proc.stdout || JSON.stringify({ ok: false, error: proc.stderr }));
      } catch (err) {
        res.writeHead(400, { "Content-Type": MIME[".json"] });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      }
    });
    return;
  }

  if (url.pathname === "/api/addition" && req.method === "POST") {
    let body = "";
    req.on("data", (c) => { body += c; });
    req.on("end", () => {
      try {
        const p = JSON.parse(body);
        const cli = [path.join(__dirname, "audit-engine.mjs"), "record-addition", "--summary", p.summary || "", "--delta-hours", String(p.deltaHours || 0)];
        if (p.runId) cli.push("--run", p.runId);
        if (p.ac) cli.push("--ac", p.ac);
        const proc = spawnSync(process.execPath, cli, { cwd: WORKSPACE, env: { ...process.env, CLAUDE_PROJECT_DIR: WORKSPACE }, encoding: "utf8" });
        res.writeHead(proc.status === 0 ? 200 : 400, { "Content-Type": MIME[".json"] });
        res.end(proc.stdout || JSON.stringify({ ok: false, error: proc.stderr }));
      } catch (err) {
        res.writeHead(400, { "Content-Type": MIME[".json"] });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      }
    });
    return;
  }

  const rel = url.pathname === "/" ? "index.html" : url.pathname.replace(/^\/+/, "");
  const fp = path.resolve(UI_DIR, rel);
  if (!fp.startsWith(UI_DIR) || !fs.existsSync(fp)) { res.writeHead(404); res.end("Not found"); return; }
  res.writeHead(200, { "Content-Type": MIME[path.extname(fp)] || "application/octet-stream" });
  fs.createReadStream(fp).pipe(res);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`AI-SDLC Dev Helper Workbench running at http://127.0.0.1:${PORT}`);
  console.log(`Workspace: ${WORKSPACE}`);
});

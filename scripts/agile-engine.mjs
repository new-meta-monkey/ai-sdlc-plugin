#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const PROJECT_DIR = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const AGILE_DIR = path.join(PROJECT_DIR, ".ai-sdlc", "agile");
const BACKLOG = path.join(AGILE_DIR, "backlog.json");
const SPRINTS = path.join(AGILE_DIR, "sprints.json");
const MAP = path.join(AGILE_DIR, "ticket-map.json");

function ensure() {
  fs.mkdirSync(AGILE_DIR, { recursive: true });
  if (!fs.existsSync(BACKLOG)) fs.writeFileSync(BACKLOG, JSON.stringify({ seq: 0, tickets: [] }, null, 2));
  if (!fs.existsSync(SPRINTS)) fs.writeFileSync(SPRINTS, JSON.stringify({ activeSprintId: null, sprints: [] }, null, 2));
  if (!fs.existsSync(MAP)) fs.writeFileSync(MAP, JSON.stringify({ mappings: {} }, null, 2));
}
const load = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const save = (f, d) => fs.writeFileSync(f, JSON.stringify(d, null, 2) + "\n");
const now = () => new Date().toISOString();
const parse = (a) => { const o = { _: [] }; for (let i = 0; i < a.length; i++) if (a[i].startsWith("--")) o[a[i].slice(2)] = a[i + 1] && !a[i + 1].startsWith("--") ? a[++i] : true; else o._.push(a[i]); return o; };

function main() {
  ensure();
  const [cmd, ...rest] = process.argv.slice(2);
  const opts = parse(rest);
  const b = load(BACKLOG), s = load(SPRINTS), m = load(MAP);

  if (cmd === "start-sprint") {
    const id = opts.id || `sprint-${String(s.sprints.length + 1).padStart(2, "0")}`;
    const sp = { id, goal: opts.goal || "Sprint Goal", status: "ACTIVE", capacityHours: Number(opts.capacity || 160), startedAt: now(), plannedEndAt: new Date(Date.now() + Number(opts.days || 10) * 86_400_000).toISOString(), endedAt: null };
    s.sprints.push(sp); s.activeSprintId = id; save(SPRINTS, s);
    console.log(JSON.stringify({ ok: true, sprint: sp }, null, 2)); return;
  }
  if (cmd === "add-ticket") {
    b.seq += 1;
    const id = opts.id || `LOC-${String(b.seq).padStart(3, "0")}`;
    const t = { id, jiraKey: opts.jira || null, title: opts.title || "Story", repo: opts.repo || "workspace", role: opts.role || "engineering", stack: opts.stack || "auto", baseHours: Number(opts.hours || 0), sprintId: opts.sprint || s.activeSprintId, status: "READY", claimedBy: null, createdAt: now() };
    b.tickets.push(t); save(BACKLOG, b);
    if (t.jiraKey) { m.mappings[id] = { jiraKey: t.jiraKey, hash: crypto.createHash("sha256").update(t.title).digest("hex").slice(0, 10), syncedAt: now() }; save(MAP, m); }
    console.log(JSON.stringify({ ok: true, ticket: t }, null, 2)); return;
  }
  if (cmd === "claim") {
    const t = b.tickets.find((x) => x.id === (opts._[0] || opts.id) || x.jiraKey === (opts._[0] || opts.id));
    if (!t) { console.error("Ticket not found"); process.exit(1); }
    t.claimedBy = opts.by || process.env.USER || process.env.USERNAME || "dev"; t.status = "IN_PROGRESS"; t.startedAt = now(); save(BACKLOG, b);
    console.log(JSON.stringify({ ok: true, ticket: t })); return;
  }
  if (cmd === "complete") {
    const t = b.tickets.find((x) => x.id === (opts._[0] || opts.id) || x.jiraKey === (opts._[0] || opts.id));
    if (t) { t.status = "DONE"; t.completedAt = now(); save(BACKLOG, b); }
    console.log(JSON.stringify({ ok: true, ticket: t })); return;
  }
  if (cmd === "close-sprint") {
    const id = opts.id || s.activeSprintId;
    const sp = s.sprints.find((x) => x.id === id);
    if (!sp) { console.error("Sprint not found"); process.exit(1); }
    sp.status = "CLOSED"; sp.endedAt = now();
    if (opts["carryover-to"]) { b.tickets.filter((t) => t.sprintId === id && t.status !== "DONE").forEach((t) => { t.sprintId = opts["carryover-to"]; }); save(BACKLOG, b); }
    save(SPRINTS, s);
    console.log(JSON.stringify({ ok: true, closed: id })); return;
  }
  console.log(JSON.stringify({ activeSprintId: s.activeSprintId, tickets: b.tickets }, null, 2));
}
main();

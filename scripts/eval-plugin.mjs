#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const errors = [];

const walk = (d, a = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f, a); else a.push(f); } return a; };

let jsonCount = 0;
for (const f of walk(ROOT).filter((x) => x.endsWith(".json"))) {
  try { JSON.parse(fs.readFileSync(f, "utf8")); jsonCount++; } catch (e) { errors.push(`Invalid JSON ${path.relative(ROOT, f)}: ${e.message}`); }
}

const names = new Set();
for (const dir of fs.readdirSync(path.join(ROOT, "skills"))) {
  const sf = path.join(ROOT, "skills", dir, "SKILL.md");
  if (!fs.existsSync(sf)) { errors.push(`Missing SKILL.md in skills/${dir}`); continue; }
  const txt = fs.readFileSync(sf, "utf8");
  const fm = txt.match(/^---\n([\s\S]*?)\n---/);
  if (!fm) { errors.push(`Missing frontmatter in ${dir}`); continue; }
  const m = fm[1].match(/^name:\s*(.+)$/m);
  if (!m) errors.push(`Missing name in ${dir}`);
  else { if (names.has(m[1].trim())) errors.push(`Duplicate skill ${m[1].trim()}`); names.add(m[1].trim()); }
  if (!/Anti-Rationalization/i.test(txt)) errors.push(`Missing Anti-Rationalization in ${dir}`);
}

const agentsLines = fs.readFileSync(path.join(ROOT, "AGENTS.md"), "utf8").split("\n").length;
if (agentsLines > 150) errors.push(`AGENTS.md exceeds 150-line cache efficiency budget (${agentsLines} lines).`);

console.log(`v3.2 Self-Eval: ${jsonCount} JSONs, ${names.size} skills, AGENTS.md=${agentsLines} lines. Errors: ${errors.length}`);
if (errors.length) { errors.forEach((e) => console.error(` - ${e}`)); process.exit(1); }

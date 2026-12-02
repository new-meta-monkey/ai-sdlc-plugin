#!/usr/bin/env node
/**
 * Strict CI Self-Eval Validator for AI-SDLC v3.3.
 * Catches silent YAML frontmatter parse errors (unquoted ': ', leading brackets, invalid slugs, name/dir mismatch).
 * Also scans every text file for escape corruption (control bytes, orphan lines, tab indentation),
 * flags the GitHub-forbidden secrets context inside workflow `if:` conditions,
 * and enforces Anthropic skill rules (name <= 64 chars, no angle brackets in descriptions).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const errors = [];

const walk = (d, a = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f, a); else a.push(f); } return a; };
const rel = (f) => path.relative(ROOT, f).split(path.sep).join("/");

function validateFrontmatter(relPath, txt, expectedName = null, isSkill = false) {
  const fm = txt.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fm) { errors.push(`Missing YAML frontmatter in ${relPath}`); return null; }
  const fields = {};
  for (const rawLine of fm[1].split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf(":");
    if (idx === -1) { errors.push(`Malformed YAML line in ${relPath}: ${line}`); continue; }
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    const isQuoted = (val.startsWith('"') && val.endsWith('"') && val.length >= 2) || (val.startsWith("'") && val.endsWith("'") && val.length >= 2);
    if (!isQuoted) {
      if (val.includes(": ") || val.endsWith(":")) errors.push(`Unquoted colon in YAML '${key}' in ${relPath} (wrap value in double quotes)`);
      if (/^[[{*&!>@|]/.test(val)) errors.push(`Unquoted YAML structural char in '${key}' in ${relPath} (wrap value in double quotes)`);
    }
    fields[key] = isQuoted ? val.slice(1, -1) : val;
  }
  if (!fields.name) errors.push(`Missing 'name' in ${relPath}`);
  else if (!/^[a-z0-9-]+$/.test(fields.name)) errors.push(`Invalid name slug '${fields.name}' in ${relPath}`);
  else if (fields.name.length > 64) errors.push(`Name exceeds 64 chars in ${relPath}`);
  if (expectedName && fields.name !== expectedName) errors.push(`Name '${fields.name}' does not match folder/file '${expectedName}' in ${relPath}`);
  if (!fields.description) errors.push(`Missing 'description' in ${relPath}`);
  if (fields.description && fields.description.length > 1024) errors.push(`Description exceeds 1024 chars in ${relPath}`);
  if (isSkill && fields.description && /[<>]/.test(fields.description)) errors.push(`Angle bracket in description in ${relPath} (Anthropic skill rules forbid < and >; use words or the unicode arrow)`);
  return fields;
}

// ---- Escape-corruption scans (all text files) ----
const TEXT_EXT = new Set([".md", ".json", ".yml", ".yaml", ".mjs", ".js", ".html", ".toml", ".txt"]);
const allFiles = walk(ROOT);
let scanned = 0;
for (const f of allFiles) {
  if (!TEXT_EXT.has(path.extname(f))) continue;
  scanned++;
  const text = fs.readFileSync(f, "utf8");
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    for (let j = 0; j < lines[i].length; j++) {
      const c = lines[i].charCodeAt(j);
      if (c < 0x20 && c !== 0x09 && c !== 0x0d) {
        errors.push(`Control byte 0x${c.toString(16).padStart(2, "0")} in ${rel(f)} line ${i + 1} (corrupted escape, e.g. \\b flattened to a backspace byte)`);
        break;
      }
    }
  }
  if (f.endsWith(".yml") || f.endsWith(".yaml")) {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/^\t/.test(line) || /^ +\t/.test(line)) errors.push(`Tab indentation in ${rel(f)} line ${i + 1} (YAML forbids tabs for indentation)`);
      // GitHub Actions forbids the secrets context in `if:` conditions (job or step level):
      // the platform rejects the whole workflow file ("Unrecognized named-value: 'secrets'")
      // before any job runs, and no YAML parser catches it. Compute booleans into env instead.
      if (/^\s*if:.*\bsecrets\./.test(line)) errors.push(`Secrets context in if: condition in ${rel(f)} line ${i + 1} (GitHub rejects the workflow file; compute a boolean into env at job level and test env instead)`);
      // Orphan line: column-0 text that is not a key, list item, comment, or document marker
      // usually means a block scalar was broken by a flattened \n escape.
      if (line.length > 0 && !/^\s/.test(line) && !/^[A-Za-z0-9_"'-][^:]*:/.test(line) && !line.startsWith("- ") && !line.startsWith("#") && line !== "---" && line !== "...") {
        errors.push(`Orphan line at column 0 in ${rel(f)} line ${i + 1} (possible broken block scalar from a flattened \\n escape): "${line.slice(0, 60)}"`);
      }
    }
  }
}

let jsonCount = 0;
for (const f of allFiles.filter((x) => x.endsWith(".json"))) {
  try { JSON.parse(fs.readFileSync(f, "utf8")); jsonCount++; } catch (e) { errors.push(`Invalid JSON ${rel(f)}: ${e.message}`); }
}

// ---- Upstream-skills registry structure (sync-upstream-skills.mjs depends on it) ----
const upstreamPath = path.join(ROOT, "config", "upstream-skills.json");
if (fs.existsSync(upstreamPath)) {
  try {
    const reg = JSON.parse(fs.readFileSync(upstreamPath, "utf8"));
    for (const [key, src] of Object.entries(reg.sources || {})) {
      if (!src.repo || typeof src.repo !== "string") errors.push(`upstream-skills source '${key}' missing repo`);
      if (!Array.isArray(src.skills) || src.skills.some((s) => !s.name)) errors.push(`upstream-skills source '${key}' has skills without a name`);
    }
  } catch { /* JSON parse error already reported above */ }
}

const names = new Set();
for (const dir of fs.readdirSync(path.join(ROOT, "skills"))) {
  const sf = path.join(ROOT, "skills", dir, "SKILL.md");
  if (!fs.existsSync(sf)) { errors.push(`Missing SKILL.md in skills/${dir}`); continue; }
  const txt = fs.readFileSync(sf, "utf8");
  const fields = validateFrontmatter(`skills/${dir}/SKILL.md`, txt, dir, true);
  if (fields?.name) {
    if (names.has(fields.name)) errors.push(`Duplicate skill name: ${fields.name}`);
    names.add(fields.name);
  }
  if (!/Anti-Rationalization/i.test(txt)) errors.push(`Missing Anti-Rationalization in skills/${dir}/SKILL.md`);
}

for (const af of fs.readdirSync(path.join(ROOT, "agents")).filter((x) => x.endsWith(".md"))) {
  validateFrontmatter(`agents/${af}`, fs.readFileSync(path.join(ROOT, "agents", af), "utf8"), af.replace(/\.md$/, ""));
}

const copilotDir = path.join(ROOT, "adapters", "copilot", ".github", "agents");
if (fs.existsSync(copilotDir)) {
  for (const af of fs.readdirSync(copilotDir).filter((x) => x.endsWith(".agent.md"))) {
    validateFrontmatter(`adapters/copilot/.github/agents/${af}`, fs.readFileSync(path.join(copilotDir, af), "utf8"), af.replace(/\.agent\.md$/, ""));
  }
}

const agentsLines = fs.readFileSync(path.join(ROOT, "AGENTS.md"), "utf8").split("\n").length;
if (agentsLines > 150) errors.push(`AGENTS.md exceeds 150-line cache budget (${agentsLines} lines)`);

console.log(`v3.3.3 Strict Self-Eval: ${jsonCount} JSONs, ${names.size} skills, AGENTS.md=${agentsLines} lines, ${scanned} files scanned. Errors: ${errors.length}`);
if (errors.length) { errors.forEach((e) => console.error(` - ${e}`)); process.exit(1); }

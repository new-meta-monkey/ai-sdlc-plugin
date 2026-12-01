#!/usr/bin/env node
/**
 * AI-SDLC plugin self-eval (zero-dependency).
 * Validates: every JSON parses; every skill frontmatter is valid YAML for the
 * constrained name+description format (plain scalars containing ": " are
 * rejected exactly as a real YAML parser rejects them); no control-byte
 * corruption in text files (flattened escapes such as \b -> backspace);
 * no orphan lines or tab indentation in workflow YAML (broken block
 * scalars from flattened \n escapes). Run a full YAML parser in release
 * checks for complete coverage.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const errors = [];

const walk = (d, a = []) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.name === ".git") continue;
    const f = path.join(d, e.name);
    if (e.isDirectory()) walk(f, a);
    else a.push(f);
  }
  return a;
};
const rel = (f) => path.relative(ROOT, f);
const allFiles = walk(ROOT);

// 1. Every JSON file must parse.
let jsonCount = 0;
for (const f of allFiles.filter((x) => x.endsWith(".json"))) {
  try { JSON.parse(fs.readFileSync(f, "utf8")); jsonCount++; }
  catch (e) { errors.push(`Invalid JSON ${rel(f)}: ${e.message}`); }
}

// 2. Skill frontmatter: YAML-subset validation for the name+description format.
function parseFrontmatter(fmText, dir) {
  const out = {};
  for (const rawLine of fmText.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const m = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!m) { errors.push(`skills/${dir}: frontmatter line is not "key: value" -> "${line.slice(0, 60)}"`); continue; }
    const key = m[1];
    const value = m[2].trim();
    if (value.startsWith('"')) {
      if (!/^"(?:[^"\\]|\\.)*"$/.test(value)) { errors.push(`skills/${dir}: frontmatter "${key}" has unbalanced double quotes`); continue; }
      try { out[key] = JSON.parse(value); } catch { errors.push(`skills/${dir}: frontmatter "${key}" is not valid double-quoted YAML`); }
    } else if (value.startsWith("'")) {
      if (!/^'(?:[^']|'')*'$/.test(value)) { errors.push(`skills/${dir}: frontmatter "${key}" has unbalanced single quotes`); continue; }
      out[key] = value.slice(1, -1).replace(/''/g, "'");
    } else if (/: /.test(value) || value.endsWith(":")) {
      errors.push(`skills/${dir}: frontmatter "${key}" is an unquoted plain scalar containing ": " (invalid YAML). Wrap the value in double quotes.`);
    } else if (/^[&*!|>%@`,#[\]{}]/.test(value) || value.startsWith("- ") || value.startsWith("? ")) {
      errors.push(`skills/${dir}: frontmatter "${key}" starts with a YAML indicator character. Wrap the value in double quotes.`);
    } else if (/ #/.test(value)) {
      errors.push(`skills/${dir}: frontmatter "${key}" contains " #" which YAML reads as a comment. Wrap the value in double quotes.`);
    } else {
      out[key] = value;
    }
  }
  return out;
}

const names = new Set();
for (const dir of fs.readdirSync(path.join(ROOT, "skills"))) {
  const sf = path.join(ROOT, "skills", dir, "SKILL.md");
  if (!fs.existsSync(sf)) { errors.push(`Missing SKILL.md in skills/${dir}`); continue; }
  const txt = fs.readFileSync(sf, "utf8");
  const fm = txt.match(/^---\n([\s\S]*?)\n---/);
  if (!fm) { errors.push(`Missing frontmatter in ${dir}`); continue; }
  const parsed = parseFrontmatter(fm[1], dir);
  const name = parsed.name;
  if (!name) errors.push(`Missing or invalid name in ${dir}`);
  else {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 64) errors.push(`Skill name "${name}" in ${dir} must be lowercase hyphen-case, max 64 chars`);
    if (names.has(name)) errors.push(`Duplicate skill ${name}`);
    names.add(name);
  }
  const desc = parsed.description;
  if (!desc) errors.push(`Missing or invalid description in ${dir}`);
  else if (desc.length > 1024) errors.push(`Description in ${dir} exceeds 1024 chars (${desc.length})`);
  else if (/[<>]/.test(desc)) errors.push(`Description in ${dir} contains angle brackets (< or >), which the Agent Skills validator rejects. Use "→" or words instead of "->".`);
  if (!/Anti-Rationalization/i.test(txt)) errors.push(`Missing Anti-Rationalization in ${dir}`);
}

// 3. Corruption scans: control bytes + broken YAML block scalars.
const TEXT_EXT = new Set([".md", ".mjs", ".js", ".json", ".yml", ".yaml", ".toml", ".html", ".txt", ".sh"]);
let scanned = 0;
for (const f of allFiles) {
  const ext = path.extname(f).toLowerCase();
  if (!TEXT_EXT.has(ext)) continue;
  scanned++;
  const buf = fs.readFileSync(f);
  let line = 1;
  for (let i = 0; i < buf.length; i++) {
    const b = buf[i];
    if (b === 0x0a) line++;
    else if (b < 0x20 && b !== 0x09 && b !== 0x0d) {
      errors.push(`Control byte 0x${b.toString(16).padStart(2, "0")} in ${rel(f)} line ${line} (corrupted escape, e.g. \\b flattened to a backspace byte)`);
    }
  }
  if (ext === ".yml" || ext === ".yaml") {
    buf.toString("utf8").split("\n").forEach((l, idx) => {
      if (l.startsWith("\t")) {
        errors.push(`Tab indentation in ${rel(f)} line ${idx + 1} (YAML forbids tabs for indentation)`);
      } else if (l.trim() && l[0] !== " " && l[0] !== "#" && !/^[A-Za-z0-9_-]+:/.test(l) && l.trim() !== "---" && l.trim() !== "...") {
        errors.push(`Orphan line at column 0 in ${rel(f)} line ${idx + 1} (possible broken block scalar from a flattened \\n escape): "${l.trim().slice(0, 60)}"`);
      }
    });
  }
}

const agentsLines = fs.readFileSync(path.join(ROOT, "AGENTS.md"), "utf8").split("\n").length;
if (agentsLines > 150) errors.push(`AGENTS.md exceeds 150-line cache efficiency budget (${agentsLines} lines).`);

console.log(`v3.2.1 Self-Eval: ${jsonCount} JSONs, ${names.size} skills, AGENTS.md=${agentsLines} lines, ${scanned} files scanned. Errors: ${errors.length}`);
if (errors.length) { errors.forEach((e) => console.error(` - ${e}`)); process.exit(1); }

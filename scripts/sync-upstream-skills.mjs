#!/usr/bin/env node
/**
 * Curated Upstream Skill Syncer (Zero Dependencies, Corporate-Mirror Friendly).
 * Syncs approved skills from config/upstream-skills.json into `.ai-sdlc/vendor-skills/`
 * (and optionally into `.claude/skills/`, `.github/skills/`, or `.agents/skills/`),
 * automatically excluding competing meta-routers (ask-matt, using-agent-skills).
 *
 * Usage:
 *   node scripts/sync-upstream-skills.mjs --list
 *   node scripts/sync-upstream-skills.mjs --sources angular-official,ng-agentic-skills --workspace . --link-to claude
 *   node scripts/sync-upstream-skills.mjs --all --workspace . --link-to claude
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(__dirname, "..");
const REGISTRY_PATH = path.join(PLUGIN_ROOT, "config", "upstream-skills.json");

const args = process.argv.slice(2);
const get = (k, fb = "") => { const i = args.indexOf(`--${k}`); return i !== -1 && args[i + 1] ? args[i + 1] : fb; };

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function main() {
  const reg = JSON.parse(fs.readFileSync(REGISTRY_PATH, "utf8"));
  const excluded = new Set(reg.policy?.excludeCompetingRouters || []);

  if (args.includes("--list")) {
    for (const [id, src] of Object.entries(reg.sources)) {
      console.log(`\n[${id}] ${src.repo}`);
      console.log(`  CLI: ${src.installCmd}`);
      for (const s of src.skills) console.log(`  - ${s.name} (${s.phase}): ${s.purpose}`);
    }
    return;
  }

  const workspace = path.resolve(get("workspace", process.cwd()));
  const selectedKeys = args.includes("--all")
    ? Object.keys(reg.sources)
    : get("sources", "angular-official,ng-agentic-skills").split(",").map((x) => x.trim()).filter(Boolean);
  const linkTo = get("link-to", "");

  const vendorRoot = path.join(workspace, ".ai-sdlc", "vendor-skills");
  const cacheRoot = path.join(os.homedir(), ".ai-sdlc", "upstream-cache");
  fs.mkdirSync(vendorRoot, { recursive: true });
  fs.mkdirSync(cacheRoot, { recursive: true });

  let installed = 0;
  for (const key of selectedKeys) {
    const src = reg.sources[key];
    if (!src) { console.error(`Unknown source: ${key}`); continue; }
    const cloneDir = path.join(cacheRoot, key);
    if (!fs.existsSync(cloneDir)) {
      console.log(`Cloning ${src.repo} (shallow)...`);
      execSync(`git clone --depth 1 "${src.repo}.git" "${cloneDir}"`, { stdio: "inherit" });
    } else {
      console.log(`Updating ${key}...`);
      execSync("git pull --ff-only", { cwd: cloneDir, stdio: "ignore" });
    }

    const baseSkillsDir = path.join(cloneDir, src.path);
    for (const skill of src.skills) {
      if (excluded.has(skill.name)) continue;
      const skillSrc = path.join(baseSkillsDir, skill.name);
      if (!fs.existsSync(path.join(skillSrc, "SKILL.md"))) {
        console.warn(`  [skip] ${key}:${skill.name} not found at ${skillSrc}`);
        continue;
      }
      copyDir(skillSrc, path.join(vendorRoot, skill.name));
      if (linkTo === "claude") copyDir(skillSrc, path.join(workspace, ".claude", "skills", skill.name));
      if (linkTo === "copilot") copyDir(skillSrc, path.join(workspace, ".github", "skills", skill.name));
      if (linkTo === "codex") copyDir(skillSrc, path.join(workspace, ".agents", "skills", skill.name));
      installed++;
      console.log(`  [ok] Synced ${key}:${skill.name}`);
    }
  }
  console.log(`\nSynced ${installed} curated upstream skills into ${vendorRoot} (competing routers excluded).`);
}

main();

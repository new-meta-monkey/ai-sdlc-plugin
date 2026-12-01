#!/usr/bin/env node
/**
 * Detached Shadow-Clone Team Sync Daemon (Zero Merge Conflicts, Zero Product Repo Pollution).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";

const parse = (a) => { const o = {}; for (let i = 0; i < a.length; i++) if (a[i].startsWith("--")) o[a[i].slice(2)] = a[i + 1] && !a[i + 1].startsWith("--") ? a[++i] : true; return o; };
const run = (cmd, cwd) => execSync(cmd, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sanitize = (s, fb = "dev") => String(s || fb).trim().toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || fb;

function pullConfigs(mirrorDir, sdlcDir, project) {
  const pairs = [
    [path.join(mirrorDir, "org-config.json"), path.join(sdlcDir, "org-config.json")],
    [path.join(mirrorDir, "model-pricing.json"), path.join(sdlcDir, "model-pricing.json")],
    [path.join(mirrorDir, "projects", project, "project-config.json"), path.join(sdlcDir, "project-config.json")],
    [path.join(mirrorDir, "projects", project, "CONSTRAINTS.md"), path.join(path.dirname(sdlcDir), "CONSTRAINTS.md")],
    [path.join(mirrorDir, "projects", project, "GLOSSARY.md"), path.join(path.dirname(sdlcDir), "GLOSSARY.md")]
  ];
  for (const [src, dst] of pairs) {
    if (!fs.existsSync(src)) continue;
    if (src.endsWith(".json")) {
      const rem = JSON.parse(fs.readFileSync(src, "utf8"));
      const loc = fs.existsSync(dst) ? JSON.parse(fs.readFileSync(dst, "utf8")) : { configVersion: 0 };
      if ((rem.configVersion || 1) > (loc.configVersion || 0)) fs.copyFileSync(src, dst);
    } else {
      fs.copyFileSync(src, dst);
    }
  }
}

function main() {
  const opts = parse(process.argv.slice(2));
  const ws = opts.workspace || process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const mode = opts.mode || "both";
  const debounce = Number(opts["debounce-mins"] || 0);
  const sdlcDir = path.join(ws, ".ai-sdlc");
  const cfgPath = path.join(sdlcDir, "project-config.json");
  if (!fs.existsSync(cfgPath)) process.exit(0);

  const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
  if (!cfg.auditHub?.repo) process.exit(0);

  const stamp = path.join(sdlcDir, ".last-sync-stamp");
  if (mode === "push" && debounce > 0 && fs.existsSync(stamp)) {
    if ((Date.now() - Number(fs.readFileSync(stamp, "utf8"))) / 60_000 < debounce) process.exit(0);
  }

  let email = "";
  try { email = run("git config user.email", ws); } catch {}
  const dev = sanitize(email ? email.split("@")[0] : (process.env.USER || process.env.USERNAME), "dev");
  const org = sanitize(cfg.org, "default-org");
  const project = sanitize(cfg.project, "default-project");
  const mirror = path.join(os.homedir(), ".ai-sdlc", "hub-mirror", cfg.auditHub.repo.replace(/[\\/]/g, "__"));
  const remoteUrl = cfg.auditHub.remoteUrl || `https://github.com/${cfg.auditHub.repo}.git`;
  const syncBranch = `sync/${project}/${dev}`;

  if (!fs.existsSync(mirror)) {
    fs.mkdirSync(path.dirname(mirror), { recursive: true });
    run(`git clone --depth 1 "${remoteUrl}" "${mirror}"`, os.homedir());
  }
  // A --depth 1 clone tracks main only, so --force-with-lease on the sync
  // branch has no remote-tracking ref to compare against and git refuses
  // every repeat sync with "stale info". Widen the fetch spec on every run
  // (idempotent, also heals mirrors cloned before this fix) and fetch all
  // branches, still shallow so the mirror stays lean.
  run(`git config remote.origin.fetch "+refs/heads/*:refs/remotes/origin/*"`, mirror);
  run("git fetch --depth 1 origin", mirror);

  if (mode === "pull" || mode === "both") {
    run("git checkout -B main origin/main", mirror);
    pullConfigs(mirror, sdlcDir, project);
  }

  if (mode === "push" || mode === "both") {
    run(`git checkout -B "${syncBranch}" origin/main`, mirror);
    const root = cfg.auditHub.telemetryRoot || "telemetry";
    const devBase = path.join(mirror, root, "org", org, "project", project, "dev", dev);

    const runsDir = path.join(sdlcDir, "runs");
    if (fs.existsSync(runsDir)) {
      for (const id of fs.readdirSync(runsDir)) {
        const src = path.join(runsDir, id);
        if (!fs.existsSync(path.join(src, "state.json"))) continue;
        const st = JSON.parse(fs.readFileSync(path.join(src, "state.json"), "utf8"));
        const ym = (st.createdAt || new Date().toISOString()).slice(0, 7);
        const dst = path.join(devBase, ym, id);
        fs.mkdirSync(dst, { recursive: true });
        for (const f of ["state.json", "audit.jsonl", "metrics.json", "efficiency-report.md"]) {
          if (fs.existsSync(path.join(src, f))) fs.copyFileSync(path.join(src, f), path.join(dst, f));
        }
      }
    }

    const adhocDir = path.join(sdlcDir, "adhoc");
    if (cfg.auditHub.syncAdhocRuns !== false && fs.existsSync(adhocDir)) {
      const dst = path.join(devBase, "adhoc");
      fs.mkdirSync(dst, { recursive: true });
      for (const f of fs.readdirSync(adhocDir).filter((x) => x.endsWith(".json"))) fs.copyFileSync(path.join(adhocDir, f), path.join(dst, f));
    }

    const relAdd = path.posix.join(root, "org", org, "project", project, "dev", dev);
    if (run("git status --porcelain", mirror)) {
      run(`git add "${relAdd}"`, mirror);
      run(`git commit -m "chore(telemetry): sync ${project}/${dev} (${new Date().toISOString()})"`, mirror);
      run(`git push --force-with-lease origin "${syncBranch}"`, mirror);
      fs.writeFileSync(stamp, String(Date.now()));
    }
  }
}

main();

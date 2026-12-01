#!/usr/bin/env node
/**
 * Deterministic Multi-Repo / Monorepo Workspace Manager.
 * Generates `.ai-sdlc/workspace.json` + IDE `<project>.code-workspace` without forcing a monorepo merge.
 */
import fs from "node:fs";
import path from "node:path";

const WORKSPACE = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const SDLC_DIR = path.join(WORKSPACE, ".ai-sdlc");
const WS_FILE = path.join(SDLC_DIR, "workspace.json");

function detectStack(dir) {
  if (!fs.existsSync(dir)) return "unknown";
  if (fs.existsSync(path.join(dir, "pom.xml")) || fs.existsSync(path.join(dir, "build.gradle")) || fs.existsSync(path.join(dir, "build.gradle.kts"))) return "spring-boot";
  if (fs.existsSync(path.join(dir, "angular.json"))) return "angular";
  if (fs.existsSync(path.join(dir, "playwright.config.ts")) || fs.existsSync(path.join(dir, "playwright.config.js"))) return "qa-playwright";
  if (fs.readdirSync(dir).some((f) => f.endsWith(".sln") || f.endsWith(".csproj"))) return "dotnet";
  if (fs.existsSync(path.join(dir, "flyway.conf")) || fs.existsSync(path.join(dir, "db", "migration"))) return "sql-db";
  const pkgPath = path.join(dir, "package.json");
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
      const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      if (deps.react || deps["react-dom"]) return "react";
    } catch {}
  }
  return "generic";
}

function writeIdeWorkspace(ws) {
  const idePath = path.join(WORKSPACE, `${ws.workspaceId}.code-workspace`);
  const folders = [{ name: `${ws.workspaceId} (Coordinator)`, path: "." }];
  for (const r of ws.repos) folders.push({ name: `${r.id} [${r.stack}]`, path: r.localPath });
  fs.writeFileSync(idePath, JSON.stringify({ folders, settings: { "files.exclude": { "**/.ai-sdlc/logs": true } } }, null, 2) + "\n");
  return idePath;
}

async function readStdin() {
  if (process.stdin.isTTY) return "";
  const c = [];
  for await (const ch of process.stdin) c.push(ch);
  return Buffer.concat(c).toString("utf8");
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  fs.mkdirSync(SDLC_DIR, { recursive: true });
  const ws = fs.existsSync(WS_FILE)
    ? JSON.parse(fs.readFileSync(WS_FILE, "utf8"))
    : { workspaceId: path.basename(WORKSPACE), topology: "virtual-multi-repo", repos: [] };

  if (cmd === "on-dir-added") {
    const raw = await readStdin();
    const ev = raw ? (() => { try { return JSON.parse(raw); } catch { return {}; } })() : {};
    const addedDir = ev.directory || ev.path;
    if (addedDir && fs.existsSync(addedDir)) {
      const abs = path.resolve(addedDir);
      if (!ws.repos.some((r) => path.resolve(r.localPath) === abs)) {
        ws.repos.push({ id: path.basename(abs), localPath: abs, stack: detectStack(abs), role: "engineering" });
        fs.writeFileSync(WS_FILE, JSON.stringify(ws, null, 2) + "\n");
        writeIdeWorkspace(ws);
      }
    }
    return;
  }

  if (cmd === "init" || cmd === "add") {
    const paths = rest.filter((a) => !a.startsWith("--"));
    const idIdx = rest.indexOf("--name");
    if (idIdx !== -1 && rest[idIdx + 1]) ws.workspaceId = rest[idIdx + 1];
    for (const p of paths) {
      const abs = path.resolve(p);
      if (!ws.repos.some((r) => path.resolve(r.localPath) === abs)) {
        ws.repos.push({ id: path.basename(abs), localPath: abs, stack: detectStack(abs), role: "engineering" });
      }
    }
    ws.topology = ws.repos.length > 1 ? "virtual-multi-repo" : "single-repo";
    fs.writeFileSync(WS_FILE, JSON.stringify(ws, null, 2) + "\n");
    const ideFile = writeIdeWorkspace(ws);
    console.log(JSON.stringify({ ok: true, workspaceFile: WS_FILE, ideWorkspaceFile: ideFile, repos: ws.repos }, null, 2));
    return;
  }

  console.log(JSON.stringify(ws, null, 2));
}

main();

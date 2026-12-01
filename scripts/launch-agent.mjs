#!/usr/bin/env node
/**
 * Cross-Repo Agent Launcher: reads `.ai-sdlc/workspace.json` and launches Claude Code
 * with `--add-dir` for every registered repo + `--plugin-dir` automatically (zero manual IDE setup).
 */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(__dirname, "..");
const WORKSPACE = process.cwd();
const WS_FILE = path.join(WORKSPACE, ".ai-sdlc", "workspace.json");

const ws = fs.existsSync(WS_FILE) ? JSON.parse(fs.readFileSync(WS_FILE, "utf8")) : { repos: [] };
const claudeArgs = ["--plugin-dir", PLUGIN_ROOT];
for (const r of ws.repos || []) {
  if (r.localPath && fs.existsSync(r.localPath)) claudeArgs.push("--add-dir", r.localPath);
}
claudeArgs.push(...process.argv.slice(2));

console.log(`Launching Claude Code with ${ws.repos?.length || 0} registered repos...`);
const child = spawn("claude", claudeArgs, { stdio: "inherit", shell: process.platform === "win32" });
child.on("exit", (code) => process.exit(code ?? 0));

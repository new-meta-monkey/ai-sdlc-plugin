#!/usr/bin/env node
/**
 * Stack-Aware Preflight Doctor (Zero LLM Tokens, <1.5s, 4h cache).
 * Checks Node, Git identity, only active stack runtimes, Snyk CLI, MCP configs, and E2E SSO storageState TTL.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execSync } from "node:child_process";

const WORKSPACE = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const SDLC_DIR = path.join(WORKSPACE, ".ai-sdlc");
const CACHE_FILE = path.join(SDLC_DIR, "doctor-cache.json");

function probe(cmd) {
  try {
    return { ok: true, output: execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 4000 }).trim().split("\n")[0] };
  } catch {
    return { ok: false, output: "" };
  }
}

function checkMcpConfigs() {
  const candidates = [
    path.join(WORKSPACE, ".mcp.json"),
    path.join(WORKSPACE, ".vscode", "mcp.json"),
    path.join(os.homedir(), ".claude.json")
  ];
  let githubMcp = false;
  let jiraMcp = false;
  for (const f of candidates) {
    if (!fs.existsSync(f)) continue;
    try {
      const txt = fs.readFileSync(f, "utf8");
      if (/github/i.test(txt)) githubMcp = true;
      if (/jira|atlassian/i.test(txt)) jiraMcp = true;
    } catch {}
  }
  return { githubMcp, jiraMcp };
}

function checkE2eAuth() {
  const authDir = path.join(SDLC_DIR, "auth");
  if (!fs.existsSync(authDir)) return { present: false, envs: [] };
  const envs = fs.readdirSync(authDir).filter((f) => f.endsWith(".meta.json")).map((f) => {
    try {
      const meta = JSON.parse(fs.readFileSync(path.join(authDir, f), "utf8"));
      const valid = meta.expiresAt ? new Date(meta.expiresAt) > new Date() : true;
      return { env: meta.env, valid, expiresAt: meta.expiresAt };
    } catch { return { env: f, valid: false }; }
  });
  return { present: envs.length > 0, envs };
}

function main() {
  const force = process.argv.includes("--force");
  if (!force && fs.existsSync(CACHE_FILE)) {
    const cached = JSON.parse(fs.readFileSync(CACHE_FILE, "utf8"));
    if (Date.now() - new Date(cached.checkedAt).getTime() < 4 * 3_600_000) {
      console.log(JSON.stringify({ ...cached, fromCache: true }, null, 2));
      return;
    }
  }

  const ws = fs.existsSync(path.join(SDLC_DIR, "workspace.json")) ? JSON.parse(fs.readFileSync(path.join(SDLC_DIR, "workspace.json"), "utf8")) : { repos: [] };
  const stacks = new Set((ws.repos || []).map((r) => r.stack));

  const checks = {
    node: { ok: Number(process.versions.node.split(".")[0]) >= 20, version: process.version, severity: "hard" },
    git: { ...probe("git --version"), severity: "hard" },
    gitUser: { ...probe("git config user.email"), severity: "hard" },
    snyk: { ...probe("snyk --version"), severity: "optional-degrade", fallback: "github-ci-hybrid" },
    ghCli: { ...probe("gh --version"), severity: "optional" }
  };

  if (stacks.has("spring-boot")) checks.java = { ...probe("java -version 2>&1"), severity: "stack" };
  if (stacks.has("dotnet")) checks.dotnet = { ...probe("dotnet --version"), severity: "stack" };
  if (stacks.has("angular") || stacks.has("react") || stacks.has("qa-playwright")) checks.npm = { ...probe("npm --version"), severity: "stack" };

  const result = {
    checkedAt: new Date().toISOString(),
    stacksDetected: [...stacks],
    checks,
    mcp: checkMcpConfigs(),
    e2eAuth: checkE2eAuth(),
    ready: checks.node.ok && checks.git.ok && checks.gitUser.ok
  };

  fs.mkdirSync(SDLC_DIR, { recursive: true });
  fs.writeFileSync(CACHE_FILE, JSON.stringify(result, null, 2) + "\n");
  console.log(JSON.stringify(result, null, 2));
}

main();

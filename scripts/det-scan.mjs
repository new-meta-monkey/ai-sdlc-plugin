#!/usr/bin/env node
/**
 * Zero-Token Deterministic Workspace & Stack Scanner.
 * Outputs compact JSON (<300 tokens) so the LLM never wastes context hunting marker files.
 */
import fs from "node:fs";
import path from "node:path";

const WORKSPACE = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const WS_FILE = path.join(WORKSPACE, ".ai-sdlc", "workspace.json");

function inspectDir(dir) {
  if (!fs.existsSync(dir)) return { path: dir, exists: false, stack: "missing" };
  const entries = fs.readdirSync(dir);
  let stack = "generic";
  if (entries.includes("pom.xml") || entries.includes("build.gradle") || entries.includes("build.gradle.kts")) stack = "spring-boot";
  else if (entries.includes("angular.json")) stack = "angular";
  else if (entries.includes("playwright.config.ts") || entries.includes("playwright.config.js")) stack = "qa-playwright";
  else if (entries.some((f) => f.endsWith(".sln") || f.endsWith(".csproj"))) stack = "dotnet";
  else if (entries.includes("flyway.conf") || fs.existsSync(path.join(dir, "db", "migration"))) stack = "sql-db";
  else if (entries.includes("package.json")) {
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
      const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      if (deps.react || deps["react-dom"]) stack = "react";
    } catch {}
  }
  return {
    id: path.basename(dir),
    path: dir,
    exists: true,
    stack,
    hasDocker: entries.includes("Dockerfile") || entries.includes("docker-compose.yml"),
    hasTests: entries.some((f) => /test|spec|__tests__/i.test(f)) || fs.existsSync(path.join(dir, "src", "test"))
  };
}

function main() {
  const ws = fs.existsSync(WS_FILE) ? JSON.parse(fs.readFileSync(WS_FILE, "utf8")) : null;
  const targets = ws?.repos?.length ? ws.repos.map((r) => r.localPath) : [WORKSPACE];
  const inventory = targets.map(inspectDir);
  console.log(JSON.stringify({ scannedAt: new Date().toISOString(), topology: ws?.topology || "single-repo", repos: inventory }, null, 2));
}

main();

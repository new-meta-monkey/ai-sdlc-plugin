#!/usr/bin/env node
/**
 * Zero-dependency PR Gate Installer (Windows / macOS / Linux).
 * Installs .github/workflows/ai-sdlc-gate.yml and .github/CODEOWNERS into any product repo,
 * replacing YOUR-ORG and setting profile/ref automatically.
 *
 * Usage:
 *   node scripts/install-pr-gate.mjs --stack spring-boot --org acme-corp --target ../orders-api
 *   node scripts/install-pr-gate.mjs --stack react --org acme-corp --target ../demo-ui --profile fast-track-poc
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACK_ROOT = path.resolve(__dirname, "..");

const args = process.argv.slice(2);
const get = (k, fb = "") => { const i = args.indexOf(`--${k}`); return i !== -1 && args[i + 1] ? args[i + 1] : fb; };

const VALID_STACKS = ["spring-boot", "dotnet", "angular", "react", "sql-db", "qa-playwright"];

function main() {
  const stack = get("stack");
  const org = get("org");
  const target = get("target");
  const ref = get("ref", "v3.2.0");
  const profile = get("profile", "enterprise");
  const beContract = args.includes("--be-contract-test");

  if (!VALID_STACKS.includes(stack) || !org || !target) {
    console.error("Usage: node scripts/install-pr-gate.mjs --stack <spring-boot|dotnet|angular|react|sql-db|qa-playwright> --org <github-org> --target <repo-dir> [--ref v3.2.0] [--profile enterprise|fast-track-poc] [--be-contract-test]");
    process.exit(1);
  }

  const targetDir = path.resolve(target);
  if (!fs.existsSync(targetDir)) {
    console.error(`Target directory does not exist: ${targetDir}`);
    process.exit(1);
  }

  const srcWorkflow = path.join(PACK_ROOT, "product-repo-callers", stack, ".github", "workflows", "ai-sdlc-gate.yml");
  const dstWorkflowDir = path.join(targetDir, ".github", "workflows");
  fs.mkdirSync(dstWorkflowDir, { recursive: true });

  let yml = fs.readFileSync(srcWorkflow, "utf8")
    .replaceAll("YOUR-ORG", org)
    .replaceAll("@v3.2.0", `@${ref}`)
    .replace("governance-profile: enterprise", `governance-profile: ${profile}`);

  if (beContract) {
    yml = yml.replace("require-be-contract-test: false", "require-be-contract-test: true");
  }

  const dstWorkflow = path.join(dstWorkflowDir, "ai-sdlc-gate.yml");
  fs.writeFileSync(dstWorkflow, yml, "utf8");

  const dstCodeowners = path.join(targetDir, ".github", "CODEOWNERS");
  if (!fs.existsSync(dstCodeowners)) {
    const srcCo = path.join(PACK_ROOT, "github-ruleset-template", "CODEOWNERS.example");
    const co = fs.readFileSync(srcCo, "utf8").replaceAll("YOUR-ORG", org);
    fs.writeFileSync(dstCodeowners, co, "utf8");
    console.log(`Installed ${dstCodeowners}`);
  } else {
    console.log(`Skipped existing ${dstCodeowners} (merge rules from github-ruleset-template/CODEOWNERS.example manually if needed).`);
  }

  console.log(`Installed ${dstWorkflow} (stack=${stack}, org=${org}, ref=${ref}, profile=${profile}).`);
}

main();

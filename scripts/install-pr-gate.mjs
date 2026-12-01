#!/usr/bin/env node
/**
 * Zero-dependency PR Gate Installer (Windows / macOS / Linux).
 * Installs .github/workflows/ai-sdlc-gate.yml and .github/CODEOWNERS into any product repo,
 * replacing YOUR-ORG and setting profile/ref automatically.
 *
 * No clone required: when run from a checkout, templates are read from the repo
 * next to this script. When run standalone (just this file downloaded), the
 * templates are fetched from GitHub itself — via `gh api` when available, else
 * HTTPS with GH_TOKEN/GITHUB_TOKEN, else anonymous (public repos only).
 *
 * Usage (from a checkout):
 *   node scripts/install-pr-gate.mjs --stack spring-boot --org acme-corp --target ../orders-api
 *   node scripts/install-pr-gate.mjs --stack react --org acme-corp --target ../demo-ui --profile fast-track-poc
 *
 * Usage (no clone — private repo, needs `gh auth login` first):
 *   gh api repos/new-meta-monkey/ai-sdlc-plugin/contents/scripts/install-pr-gate.mjs?ref=main --jq .content | base64 -d > install-pr-gate.mjs
 *   node install-pr-gate.mjs --stack spring-boot --org new-meta-monkey --target ../orders-api
 *
 * Usage (no clone — with a token):
 *   curl -fsSL -H "Authorization: Bearer $GH_TOKEN" https://raw.githubusercontent.com/new-meta-monkey/ai-sdlc-plugin/main/scripts/install-pr-gate.mjs -o install-pr-gate.mjs
 *   node install-pr-gate.mjs --stack spring-boot --org new-meta-monkey --target ../orders-api
 *
 * Flags:
 *   --stack <spring-boot|dotnet|angular|react|sql-db|qa-playwright> (required)
 *   --org <github-org> (required: org owning the product repo; also replaces YOUR-ORG)
 *   --target <repo-dir> (required)
 *   --ref <git ref, default v3.2.1> (tag/branch the installed caller pins + templates are fetched from)
 *   --profile <enterprise|fast-track-poc, default enterprise>
 *   --plugin-repo <owner/repo, default <org>/ai-sdlc-plugin> (where templates are fetched from)
 *   --be-contract-test (enable backend contract test in the caller)
 *
 * Env (remote fetch only):
 *   GH_TOKEN / GITHUB_TOKEN — Bearer token for private repos over HTTPS.
 *   AI_SDLC_RAW_BASE — override the raw-content base URL (tests, mirrors).
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACK_ROOT = path.resolve(__dirname, "..");

const args = process.argv.slice(2);
const get = (k, fb = "") => { const i = args.indexOf(`--${k}`); return i !== -1 && args[i + 1] ? args[i + 1] : fb; };

const VALID_STACKS = ["spring-boot", "dotnet", "angular", "react", "sql-db", "qa-playwright"];
const USAGE = "Usage: node scripts/install-pr-gate.mjs --stack <spring-boot|dotnet|angular|react|sql-db|qa-playwright> --org <github-org> --target <repo-dir> [--ref v3.2.1] [--profile enterprise|fast-track-poc] [--plugin-repo <owner/repo>] [--be-contract-test]";

/**
 * Read a template file: local checkout first, GitHub remote as fallback.
 * Returns the file text, or throws with a clear next step.
 */
async function readTemplate(relPath, { ref, pluginRepo }) {
  const local = path.join(PACK_ROOT, relPath);
  if (fs.existsSync(local)) return fs.readFileSync(local, "utf8");

  // Remote 1: `gh api` — works for private repos when `gh auth login` is done.
  const gh = spawnSync("gh", ["api", `repos/${pluginRepo}/contents/${relPath}?ref=${ref}`, "--jq", ".content"], { encoding: "utf8" });
  if (gh.status === 0 && gh.stdout && gh.stdout.trim()) {
    return Buffer.from(gh.stdout.replace(/\s+/g, ""), "base64").toString("utf8");
  }

  // Remote 2: raw.githubusercontent.com — token when set, anonymous otherwise.
  const base = (process.env.AI_SDLC_RAW_BASE || `https://raw.githubusercontent.com/${pluginRepo}`).replace(/\/+$/, "");
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || "";
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  let res;
  try {
    res = await fetch(`${base}/${ref}/${relPath}`, { headers });
  } catch (err) {
    throw new Error(`Could not reach GitHub to fetch ${relPath}: ${err.message}`);
  }
  if (!res.ok) {
    throw new Error(
      `Could not fetch ${relPath} from ${pluginRepo}@${ref} (HTTP ${res.status}). ` +
      `For a private repo, run \`gh auth login\` or set GH_TOKEN and retry.`
    );
  }
  return await res.text();
}

async function main() {
  const stack = get("stack");
  const org = get("org");
  const target = get("target");
  const ref = get("ref", "v3.2.1");
  const profile = get("profile", "enterprise");
  const pluginRepo = get("plugin-repo", `${org}/ai-sdlc-plugin`);
  const beContract = args.includes("--be-contract-test");

  if (!VALID_STACKS.includes(stack) || !org || !target) {
    console.error(USAGE);
    process.exit(1);
  }

  const targetDir = path.resolve(target);
  if (!fs.existsSync(targetDir)) {
    console.error(`Target directory does not exist: ${targetDir}`);
    process.exit(1);
  }

  const dstWorkflowDir = path.join(targetDir, ".github", "workflows");
  fs.mkdirSync(dstWorkflowDir, { recursive: true });

  let yml;
  try {
    yml = await readTemplate(`product-repo-callers/${stack}/.github/workflows/ai-sdlc-gate.yml`, { ref, pluginRepo });
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
  yml = yml
    .replaceAll("YOUR-ORG", org)
    .replace(/@v\d+\.\d+\.\d+/g, `@${ref}`)
    .replace("governance-profile: enterprise", `governance-profile: ${profile}`);

  if (beContract) {
    yml = yml.replace("require-be-contract-test: false", "require-be-contract-test: true");
  }

  const dstWorkflow = path.join(dstWorkflowDir, "ai-sdlc-gate.yml");
  fs.writeFileSync(dstWorkflow, yml, "utf8");

  const dstCodeowners = path.join(targetDir, ".github", "CODEOWNERS");
  if (!fs.existsSync(dstCodeowners)) {
    try {
      const co = await readTemplate("github-ruleset-template/CODEOWNERS.example", { ref, pluginRepo });
      fs.writeFileSync(dstCodeowners, co.replaceAll("YOUR-ORG", org), "utf8");
      console.log(`Installed ${dstCodeowners}`);
    } catch (err) {
      console.error(`Warning: could not install CODEOWNERS (${err.message}) — workflow installed, add CODEOWNERS manually if needed.`);
    }
  } else {
    console.log(`Skipped existing ${dstCodeowners} (merge rules from github-ruleset-template/CODEOWNERS.example manually if needed).`);
  }

  console.log(`Installed ${dstWorkflow} (stack=${stack}, org=${org}, ref=${ref}, profile=${profile}).`);
}

main();

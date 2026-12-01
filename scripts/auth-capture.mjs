#!/usr/bin/env node
/**
 * One-Time Headed E2E SSO/MFA Session Capture (Tier 2 Auth Mitigation).
 * Opens Chromium once for the human to complete corporate SSO/MFA, then saves Playwright storageState
 * to `.ai-sdlc/auth/<env>.storageState.json` (gitignored, mode 0600) for unattended headless runs.
 *
 * Usage:
 *   node scripts/auth-capture.mjs --env staging --url https://staging.app.internal --ttl-hours 8
 */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

const WORKSPACE = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const AUTH_DIR = path.join(WORKSPACE, ".ai-sdlc", "auth");

const args = process.argv.slice(2);
const get = (k, fb) => { const i = args.indexOf(`--${k}`); return i !== -1 && args[i + 1] ? args[i + 1] : fb; };

async function main() {
  const envName = get("env", "staging");
  const targetUrl = get("url", "");
  const ttlHours = Number(get("ttl-hours", 8));
  if (!targetUrl) {
    console.error("Usage: node scripts/auth-capture.mjs --env staging --url https://your-staging-app");
    process.exit(1);
  }

  fs.mkdirSync(AUTH_DIR, { recursive: true });
  const statePath = path.join(AUTH_DIR, `${envName}.storageState.json`);
  const metaPath = path.join(AUTH_DIR, `${envName}.meta.json`);

  let playwright;
  try {
    playwright = await import("playwright");
  } catch {
    console.error("Playwright is not installed in this workspace. Run 'npm install -D playwright' in your E2E repo, or run with PLAYWRIGHT_STORAGE_STATE.");
    process.exit(1);
  }

  console.log(`[auth-capture] Launching headed browser for ${envName}: ${targetUrl}`);
  console.log("[auth-capture] Complete SSO/MFA login in the browser window, then press ENTER here to save session.");

  const browser = await playwright.chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(targetUrl);

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  await new Promise((resolve) => rl.question("Press ENTER once authenticated... ", () => { rl.close(); resolve(); }));

  await context.storageState({ path: statePath });
  try { fs.chmodSync(statePath, 0o600); } catch {}
  const expiresAt = new Date(Date.now() + ttlHours * 3_600_000).toISOString();
  fs.writeFileSync(metaPath, JSON.stringify({ env: envName, url: targetUrl, capturedAt: new Date().toISOString(), expiresAt }, null, 2) + "\n");
  await browser.close();

  console.log(`[auth-capture] Saved session to ${statePath} (valid until ${expiresAt}).`);
}

main();

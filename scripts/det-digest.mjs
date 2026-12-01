#!/usr/bin/env node
/**
 * Deterministic Log & Report Digester (cuts 90% of raw CLI log tokens + detects SSO AUTH_SESSION_EXPIRED).
 * Usage:
 *   node det-digest.mjs --kind test|snyk|a11y --file <raw-output-path>
 */
import fs from "node:fs";

const args = process.argv.slice(2);
const get = (k, fb) => { const i = args.indexOf(`--${k}`); return i !== -1 && args[i + 1] ? args[i + 1] : fb; };
const kind = get("kind", "test");
const file = get("file", "");

function main() {
  const raw = file && fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";

  // Detect corporate SSO/MFA expiry so AI never hallucinates code fixes for expired E2E cookies
  if (/(login\.microsoftonline\.com|okta\.com|auth0\.com|\/oauth2\/authorize|401 Unauthorized|session expired)/i.test(raw)) {
    console.log(JSON.stringify({ kind, status: "AUTH_SESSION_EXPIRED", action: "PAUSE_AND_REFRESH_SSO", hint: "Run auth-capture.mjs or click 'Refresh E2E Login' in Dev Helper Workbench." }, null, 2));
    return;
  }

  if (kind === "snyk") {
    try {
      const data = JSON.parse(raw);
      const vulns = Array.isArray(data) ? data.flatMap((d) => d.vulnerabilities || []) : (data.vulnerabilities || []);
      const counts = { critical: 0, high: 0, medium: 0, low: 0 };
      const top5 = [];
      for (const v of vulns) {
        const sev = String(v.severity || "low").toLowerCase();
        if (counts[sev] !== undefined) counts[sev]++;
        if ((sev === "critical" || sev === "high") && top5.length < 5) {
          top5.push({ id: v.id, pkg: v.packageName || v.moduleName, severity: sev, fixedIn: v.fixedIn?.[0] || "manual" });
        }
      }
      console.log(JSON.stringify({ kind: "snyk", counts, top5 }, null, 2));
      return;
    } catch {}
  }

  const lines = raw.split("\n");
  const errorLines = lines.filter((l) => /\b(FAIL|ERROR|Exception|AssertionError|CRITICAL|SERIOUS)\b/i.test(l)).slice(0, 8);
  const passMatch = raw.match(/(\d+)\s+passed/i);
  const failMatch = raw.match(/(\d+)\s+failed/i);
  console.log(JSON.stringify({
    kind,
    passed: passMatch ? Number(passMatch[1]) : 0,
    failed: failMatch ? Number(failMatch[1]) : (errorLines.length > 0 ? 1 : 0),
    topErrors: errorLines
  }, null, 2));
}

main();

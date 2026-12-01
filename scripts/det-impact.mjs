#!/usr/bin/env node
/**
 * Deterministic Blast-Radius & Risk Tier Classifier from git diff.
 * Populates `impactedFiles[]` and classifies Low / Medium / High risk for adaptive review routing.
 */
import { execSync } from "node:child_process";

const args = process.argv.slice(2);
const baseIdx = args.indexOf("--base");
const baseRef = baseIdx !== -1 && args[baseIdx + 1] ? args[baseIdx + 1] : "HEAD~1";
const repoIdx = args.indexOf("--repo");
const repoName = repoIdx !== -1 && args[repoIdx + 1] ? args[repoIdx + 1] : "workspace";

function classifyFile(filePath, linesChanged) {
  let risk = "low";
  let layer = "app";
  if (/(auth|security|rbac|oauth|jwt|payment|billing|crypto)/i.test(filePath)) { risk = "high"; layer = "security"; }
  else if (/(migration|flyway|liquibase|schema|\.sql$)/i.test(filePath)) { risk = "high"; layer = "database"; }
  else if (/(openapi|swagger|contracts[\\/]|proto$)/i.test(filePath)) { risk = "high"; layer = "contract"; }
  else if (/(controller|service|component|guard|interceptor)/i.test(filePath) || linesChanged > 120) { risk = "medium"; layer = "domain"; }
  return { risk, layer };
}

function main() {
  let numstat = "";
  let statusLines = "";
  try {
    numstat = execSync(`git diff --numstat ${baseRef}`, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    statusLines = execSync(`git diff --name-status ${baseRef}`, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    console.log(JSON.stringify({ repo: repoName, riskTier: "low", totalLoc: 0, impactedFiles: [], recommendedPersonas: [] }, null, 2));
    return;
  }

  const actionMap = {};
  for (const line of statusLines.trim().split("\n").filter(Boolean)) {
    const [st, fp] = line.split(/\t+/);
    actionMap[fp] = st.startsWith("A") ? "CREATE" : st.startsWith("D") ? "DELETE" : "MODIFY";
  }

  const impactedFiles = [];
  let totalLoc = 0;
  let highCount = 0;

  for (const line of numstat.trim().split("\n").filter(Boolean)) {
    const [add, del, fp] = line.split(/\t+/);
    const loc = (Number(add) || 0) + (Number(del) || 0);
    totalLoc += loc;
    const { risk, layer } = classifyFile(fp, loc);
    if (risk === "high") highCount++;
    impactedFiles.push({ repo: repoName, path: fp, action: actionMap[fp] || "MODIFY", layer, risk, loc });
  }

  const riskTier = highCount > 0 || totalLoc > 600 ? "high" : (totalLoc > 150 || impactedFiles.some((f) => f.risk === "medium") ? "medium" : "low");
  const recommendedPersonas =
    riskTier === "low" ? [] :
    riskTier === "medium" ? ["code-reviewer", "security-a11y-auditor"] :
    ["code-reviewer", "security-a11y-auditor", ...(impactedFiles.some((f) => f.layer === "database") ? ["db-migration-auditor"] : []), "qa-test-auditor", "web-perf-auditor"];

  console.log(JSON.stringify({ repo: repoName, riskTier, totalLoc, impactedFiles, recommendedPersonas }, null, 2));
}

main();

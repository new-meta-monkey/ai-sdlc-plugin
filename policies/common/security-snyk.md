# Enterprise Security & Snyk Policy (Hybrid Local + CI)
- Run `snyk test --severity-threshold=high --json` & `snyk code test --severity-threshold=high --json` via `det-digest.mjs` when Snyk CLI is available; otherwise inspect GitHub PR security checks via GitHub MCP + OWASP static audit.
- Hardcoded secrets are hard-blocked locally; High/Critical Snyk findings warn locally and hard-block at GitHub PR merge unless waived (`[WAIVE-SNYK: <Jira-ID>]`).

---
name: ship
description: "Autopilot Verb 3 that merges approved PRs in DAG dependency order with partial-failure recovery, closes tickets with efficiency and cost summary, seals the SHA-256 ledger, syncs the Hub, and surfaces retro insights."
---

# Autopilot Verb 3: Ship (`/ai-sdlc:ship`)
- **Upstream Playbook References:** `shipping-and-launch`, `retro`.
1. Transition to `SHIPPING` and verify Checkpoint 2 status.
2. Merge PRs strictly in DAG dependency order (**DB -> BE -> FE -> QA**) via **GitHub MCP**, verifying green CI after each merge (transition to `PARTIALLY_SHIPPED` with recovery instructions if downstream fails).
3. Close Jira tickets / GitHub Issues / local backlog items with Delivery Start->End lead time, Adjusted Base vs Actual Effort, Capacity & Flow Efficiency %, and Model Cost summary.
4. Seal run: `audit-engine.mjs phase COMPLETED && audit-engine.mjs report && audit-engine.mjs verify`.
5. Trigger background Hub sync (`sync-daemon.mjs --mode push`) and surface 1-3 concrete tool/constraint improvements.

## Anti-Rationalization Rules
| Excuse | Rebuttal |
| :--- | :--- |
| "Paste raw build/Snyk logs to save a script call." | Always use `det-digest.mjs`; raw logs waste thousands of tokens and degrade reasoning. |
| "Skip brainstorming and guess ambiguous specs." | Ask 1-2 crisp questions upfront; guessing creates costly mid-build rework loops. |
| "Try to code around AUTH_SESSION_EXPIRED." | Expired staging SSO is never an app bug; pause cleanly and prompt `auth-capture.mjs`. |

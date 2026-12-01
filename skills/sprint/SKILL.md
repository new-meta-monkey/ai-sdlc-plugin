---
name: sprint
description: "Standalone utility to manage Agile backlogs and sprint cycles natively without Jira or sync clash-free with Jira using field-level Single Source of Truth mapping."
---

# Agile Backlog & Sprint Manager (`/ai-sdlc:sprint`)
- Works standalone or inside Agile projects via `node "${CLAUDE_PLUGIN_ROOT}/scripts/agile-engine.mjs"`.
- Supports `start-sprint`, `add-ticket`, `claim`, `complete`, `close-sprint --carryover-to <next>`, and clash-free `jira-map` (Jira owns business fields; Hub owns governance/efficiency fields).

## Anti-Rationalization Rules
| Excuse | Rebuttal |
| :--- | :--- |
| "Paste raw build/Snyk logs to save a script call." | Always use `det-digest.mjs`; raw logs waste thousands of tokens and degrade reasoning. |
| "Skip brainstorming and guess ambiguous specs." | Ask 1-2 crisp questions upfront; guessing creates costly mid-build rework loops. |
| "Try to code around AUTH_SESSION_EXPIRED." | Expired staging SSO is never an app bug; pause cleanly and prompt `auth-capture.mjs`. |

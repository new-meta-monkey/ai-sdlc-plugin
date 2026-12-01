---
name: sync
description: "Standalone utility to manually verify SHA-256 audit chains and synchronize partitioned telemetry and latest org or project configs with the GitHub Audit Hub."
---

# Manual Team Sync & Ledger Verify (`/ai-sdlc:sync`)
1. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/audit-engine.mjs" verify` (if active run exists).
2. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/sync-daemon.mjs" --mode both` to pull latest org/project configs + contracts from `main` and push this developer's partition to `sync/<project>/<dev>`.

## Anti-Rationalization Rules
| Excuse | Rebuttal |
| :--- | :--- |
| "Paste raw build/Snyk logs to save a script call." | Always use `det-digest.mjs`; raw logs waste thousands of tokens and degrade reasoning. |
| "Skip brainstorming and guess ambiguous specs." | Ask 1-2 crisp questions upfront; guessing creates costly mid-build rework loops. |
| "Try to code around AUTH_SESSION_EXPIRED." | Expired staging SSO is never an app bug; pause cleanly and prompt `auth-capture.mjs`. |

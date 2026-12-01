---
name: review
description: "Standalone utility to run risk-tiered diff review via det-impact with matching audit personas and optional Mermaid flow on any branch."
---

# Standalone Diff & Security/A11y Review (`/ai-sdlc:review`)
- **Upstream Playbook References:** `code-review-and-quality`, `security-and-hardening`, `performance-optimization`, `ng-performance`.
- **Standalone Mode:** Defaults to `git diff main...HEAD`. Run `det-impact.mjs` to determine risk tier and matching personas (`code-reviewer`, `security-a11y-auditor`, `db-migration-auditor`, etc.), generate a Mermaid flow if >=2 layers are touched, output findings (`confidence >= 80`), and log `audit-engine.mjs adhoc --skill review`.

## Anti-Rationalization Rules
| Excuse | Rebuttal |
| :--- | :--- |
| "Paste raw build/Snyk logs to save a script call." | Always use `det-digest.mjs`; raw logs waste thousands of tokens and degrade reasoning. |
| "Skip brainstorming and guess ambiguous specs." | Ask 1-2 crisp questions upfront; guessing creates costly mid-build rework loops. |
| "Try to code around AUTH_SESSION_EXPIRED." | Expired staging SSO is never an app bug; pause cleanly and prompt `auth-capture.mjs`. |

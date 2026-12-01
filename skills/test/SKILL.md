---
name: test
description: "Standalone utility to auto-detect stack and run build, lint, unit tests, WCAG 2.2 AA accessibility, and hybrid Snyk security checks with deterministic log digests and auto-fix loop."
---

# Standalone Test, Snyk & WCAG Runner (`/ai-sdlc:test`)
- **Upstream Playbook References:** `test-driven-development`, `debugging-and-error-recovery`, `ng-accessibility`.
- **Standalone Mode:** Zero active run needed. Run `det-scan.mjs`, execute OS-aware commands from `stacks/<stack>/stack.json`, parse via `det-digest.mjs`, fix up to 3 loops (respecting `AUTH_SESSION_EXPIRED`), and log `audit-engine.mjs adhoc --skill test`.

## Anti-Rationalization Rules
| Excuse | Rebuttal |
| :--- | :--- |
| "Paste raw build/Snyk logs to save a script call." | Always use `det-digest.mjs`; raw logs waste thousands of tokens and degrade reasoning. |
| "Skip brainstorming and guess ambiguous specs." | Ask 1-2 crisp questions upfront; guessing creates costly mid-build rework loops. |
| "Try to code around AUTH_SESSION_EXPIRED." | Expired staging SSO is never an app bug; pause cleanly and prompt `auth-capture.mjs`. |

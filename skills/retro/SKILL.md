---
name: retro
description: "Standalone utility to analyze audit trail toolInsights including remediation causes, warn overrides, spec-gap ratio, cache hit rate, and model misallocation to improve CONSTRAINTS.md and factory rules."
---

# Factory & Tool Improvement Retro (`/ai-sdlc:retro`)
- **Upstream Playbook Reference:** `mattpocock/skills:retro`.
- Inspect `.ai-sdlc/runs/*/metrics.json` `toolInsights`:
  1. Top `remediationCauses` -> tighten repo `CONSTRAINTS.md` or stack `standards.md`.
  2. Frequent `warnOverrides` -> tune noisy rules or automate fixes.
  3. High `specGapRatio` -> sharpen Discovery brainstorm prompts.
  4. Low `cacheHitRatioPct` or `modelMisallocationFlag` -> optimize model routing & `/compact` hygiene.
- Propose up to 3 concrete edits for human approval.

## Anti-Rationalization Rules
| Excuse | Rebuttal |
| :--- | :--- |
| "Paste raw build/Snyk logs to save a script call." | Always use `det-digest.mjs`; raw logs waste thousands of tokens and degrade reasoning. |
| "Skip brainstorming and guess ambiguous specs." | Ask 1-2 crisp questions upfront; guessing creates costly mid-build rework loops. |
| "Try to code around AUTH_SESSION_EXPIRED." | Expired staging SSO is never an app bug; pause cleanly and prompt `auth-capture.mjs`. |

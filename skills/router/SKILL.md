---
name: router
description: "Natural-language intent compiler and progressive disclosure router for AI-SDLC. Infers enterprise, mvp-poc, migration, brownfield-jira, or standalone mode without requiring flags."
---

# Natural-Language Intent Router
1. Parse the developer's natural language (or optional explicit flags):
   - *"POC / quick demo / MVP for X"* -> `/ai-sdlc:start` (`profile=mvp-poc`, `governance=fast-track-poc`, local-first open-source default).
   - *"Pick up ORD-400 / Jira ticket + Figma"* -> `/ai-sdlc:start` (`mode=brownfield-jira`).
   - *"Migrate / modernize X to Y"* -> `/ai-sdlc:start` (`mode=migration`).
   - *"Just review my diff / run tests / fix Snyk or WCAG"* -> Standalone utility (`/ai-sdlc:review` or `/ai-sdlc:test`) with zero ceremony.
2. Show a **3-line Confirmation Card** before heavy work unless explicit flags (`--skip-confirm`) were passed.
3. Load only the matching AI-SDLC skill, detected stack policy chain, and any synced upstream domain skill from `.ai-sdlc/vendor-skills/` (configured in `config/upstream-skills.json`).

## Anti-Rationalization Rules
| Excuse | Rebuttal |
| :--- | :--- |
| "Paste raw build/Snyk logs to save a script call." | Always use `det-digest.mjs`; raw logs waste thousands of tokens and degrade reasoning. |
| "Skip brainstorming and guess ambiguous specs." | Ask 1-2 crisp questions upfront; guessing creates costly mid-build rework loops. |
| "Try to code around AUTH_SESSION_EXPIRED." | Expired staging SSO is never an app bug; pause cleanly and prompt `auth-capture.mjs`. |

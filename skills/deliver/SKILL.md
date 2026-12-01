---
name: deliver
description: "Autopilot Verb 2 for non-blocking continuous delivery covering claim, TDD build, tests, hybrid Snyk and WCAG auto-fix, optional backend testing, late integration, risk-tiered review, PR creation, and Checkpoint 2."
---

# Autopilot Verb 2: Deliver (`/ai-sdlc:deliver`)
- **Upstream Playbook References (when installed in `.ai-sdlc/vendor-skills/`):** `test-driven-development`, `incremental-implementation`, `implement`, `frontend-ui-engineering`, `observability-and-instrumentation`, `angular-developer`, `ng-accessibility`, `ng-performance`, `debugging-and-error-recovery`, `code-review-and-quality`, `security-and-hardening`.
1. If claiming a ticket from a multi-dev plan, verify assignment via Jira/GitHub MCP or `agile-engine.mjs claim`, and initialize run (`--pre-approved` if parent Gate 1 locked).
2. **Build (`BUILDING`):**
   - Load ONLY the target repo's layered policies + stack `upstreamSkills[]`.
   - Implement in incremental TDD slices (BE against frozen OpenAPI; FE with MSW/Prism mocks + WCAG 2.2 AA; DB with expand-and-contract DDL + rollback).
   - Record explicit net-new requirements added mid-build via `audit-engine.mjs record-addition --summary "..." --delta-hours <n> --ac "AC-x"`.
3. **Test, Snyk & WCAG (`TESTING`):**
   - Run OS-aware stack commands and pipe raw logs through `scripts/det-digest.mjs`.
   - Auto-remediate up to 3 loops (`record-quality remediation --cause <type>`).
   - **Smart Ask-for-Guidance:** If `det-digest.mjs` flags `AUTH_SESSION_EXPIRED`, pause cleanly for SSO refresh (`auth-capture.mjs`). If loop 3 fails or a frozen contract breaks, pause with 2-3 options + default.
   - Log minimal summary (`record-phase-trace TESTING`).
4. **Optional Extended Phases (`BACKEND_TESTING`, `INTEGRATING`):**
   - Run registered backend contract/load tests, then swap FE mocks to live BE/DB and run Playwright + `axe-core` E2E.
5. **Risk-Tiered AI Review (`AI_REVIEW`):**
   - Run `det-impact.mjs` for deterministic risk tier (`low|medium|high`) and exact `impactedFiles[]`.
   - Low risk: inline self-check (0 subagents). Medium risk: `code-reviewer` + `security-a11y-auditor`. High risk: matching personas in parallel.
   - Open PRs via GitHub MCP with ticket refs, Impacted Files, Mermaid flow (if multi-layer), Snyk/WCAG/DB digest, and Base Est vs AI Time/Cost.
6. **Checkpoint 2:** Transition to `AWAITING_SHIP_APPROVAL` for Workbench sign-off.

## Anti-Rationalization Rules
| Excuse | Rebuttal |
| :--- | :--- |
| "Paste raw build/Snyk logs to save a script call." | Always use `det-digest.mjs`; raw logs waste thousands of tokens and degrade reasoning. |
| "Skip brainstorming and guess ambiguous specs." | Ask 1-2 crisp questions upfront; guessing creates costly mid-build rework loops. |
| "Try to code around AUTH_SESSION_EXPIRED." | Expired staging SSO is never an app bug; pause cleanly and prompt `auth-capture.mjs`. |

---
name: deliver
description: Autopilot Verb 2: Non-blocking continuous execution (Claim -> TDD Build -> Test + Hybrid Snyk + WCAG Auto-Fix -> Late Integration -> Risk-Tiered Review -> Open PRs) -> Checkpoint 2.
---

# Autopilot Verb 2: Deliver (`/ai-sdlc:deliver`)
1. If claiming a specific ticket from a multi-dev plan, verify assignment via Jira/GitHub MCP or `agile-engine.mjs claim`, and ensure active run is initialized (`--pre-approved` if parent Gate 1 already locked).
2. **Build (`BUILDING`):**
   - Load ONLY the target repo's layered policies (`policies/common/*` -> `policies/domains/<domain>-common.md` -> `CONSTRAINTS.md` -> `stacks/<stack>/standards.md`).
   - Implement in incremental TDD slices (BE against frozen OpenAPI contract; FE with MSW/Prism mocks + WCAG 2.2 AA; DB with expand-and-contract DDL + rollback).
   - Whenever the user adds an explicit net-new requirement mid-build, record it via `audit-engine.mjs record-addition --summary "..." --delta-hours <n> --ac "AC-x"`.
3. **Test, Snyk & WCAG (`TESTING`):**
   - Run OS-aware stack commands (`build`, `lint`, `test`, `a11y`, `snykSca`/`snykCode`) and pipe outputs through `scripts/det-digest.mjs` (never paste huge raw logs into context).
   - Auto-remediate up to 3 loops (logging `record-quality remediation --cause <type>`).
   - **Smart Ask-for-Guidance:** If `det-digest.mjs` returns `AUTH_SESSION_EXPIRED`, immediately pause and ask the human to refresh SSO via `auth-capture.mjs` / Workbench. If loop 3 fails or a frozen contract breaks, pause with 2-3 options + recommended default.
   - Log minimal phase summary (`record-phase-trace TESTING`).
4. **Optional Extended Phases (`BACKEND_TESTING`, `INTEGRATING`):**
   - Run any registered custom backend contract/load test phases from `config/pipeline-phases.json`, then swap FE mocks to live BE/DB and run Playwright + `axe-core` E2E (`record-phase-trace INTEGRATING`).
5. **Risk-Tiered AI Review (`AI_REVIEW`):**
   - Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/det-impact.mjs"` to compute deterministic risk tier (`low|medium|high`) and exact `impactedFiles[]`.
   - Low risk: inline self-check only (0 subagents). Medium risk: `code-reviewer` + `security-a11y-auditor`. High risk: matching personas in parallel.
   - Open PRs via GitHub MCP including Parent/Subtask IDs, Impacted Files, Mermaid flow (if multi-layer), Snyk/WCAG/DB digest, and Base Est vs AI Time/Cost.
6. **Checkpoint 2:** Transition to `AWAITING_SHIP_APPROVAL`. Invite human to review PRs and click **Approve Ship** (or audited waiver) in Dev Helper Workbench.

## Anti-Rationalization Rules
| Excuse | Rebuttal |
| :--- | :--- |
| "Paste raw build/Snyk logs to save a script call." | Always use `det-digest.mjs`; raw logs waste thousands of tokens and degrade reasoning. |
| "Skip brainstorming and guess ambiguous specs." | Ask 1-2 crisp questions upfront; guessing creates costly mid-build rework loops. |
| "Try to code around AUTH_SESSION_EXPIRED." | Expired staging SSO is never an app bug; pause cleanly and prompt `auth-capture.mjs`. |

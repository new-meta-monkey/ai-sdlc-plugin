---
name: start
description: Autopilot Verb 1: Interactive Brainstorm -> Mode-Adaptive Markdown Discovery (Enterprise, Local-First POC/MVP, Migration, or Brownfield Jira+Figma) -> Impacted Files, Mermaid Flows, Subtasks & PERT -> Checkpoint 1.
---

# Autopilot Verb 1: Start (`/ai-sdlc:start`)
1. **Run Zero-Token Scan:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/det-scan.mjs"` to detect registered repos and stacks.
2. **Stage 1 — Interactive Brainstorm (`BRAINSTORMING`):**
   - If requirements, cloud preference (`none/local-first | single-cloud | multi-cloud`), or scope have ambiguities, ask **1-2 focused questions at a time** with concrete options + recommended default until crystal clear. Confirm summary before generating docs.
   - For **Brownfield Jira + Figma**: fetch Jira Epic/Story via Jira MCP, read local Figma screenshots/tokens under `.ai-sdlc/inputs/figma/`, and perform codebase delta analysis.
3. **Initialize Ledger:** `audit-engine.mjs init --mode "<enterprise|mvp-poc|migration|brownfield-jira>" --title "..." --repos "..."`
4. **Generate Human + Agent Markdown Artifacts** under `.ai-sdlc/runs/<runId>/discovery/`:
   - **`enterprise`:** `01-prd-and-domains.md`, `02-flows-mermaid.md` (User, Functional, Data), `03-architecture-and-folders.md`, `04-data-and-schemas.md` (Entities + ERD), `05-task-map-and-setup.md` (Local-first Docker/env setup).
   - **`mvp-poc`:** Lean 3-file draft (`01-lean-prd-and-flows.md`, `02-scalable-local-architecture.md`, `03-quickstart-tasks.md`) prioritizing open-source, local-first setup with clean scale-up seams.
   - **`migration`:** Adds `06-migration-analysis.md` (cross-repo legacy audit, breaking APIs, stack modernization cutover & rollback).
   - **Conditional:** If cloud requested, add `07-cloud-strategy-adr.md` using `policies/common/cloud-decision-rubric.md`. Optionally evaluate `08-ai-opportunities.md` strictly using `policies/common/ai-value-filter.md` (never force AI).
5. **Final Plan (`plan/final-implementation-plan.md`):**
   - Record parent ticket & ACs (`record-ticket`), gaps, cross-repo dependencies, solution + `impactedFiles[]` (`CREATE|MODIFY|DELETE` + risk) + Dev Review Mermaid flow (`record-analysis`), freeze OpenAPI/DB contracts (`plan/contracts/`), create Jira/GitHub/Local subtasks mapped to ACs with PERT estimates (`record-subtask`), and set total estimate (`set-estimate`).
6. **Checkpoint 1:** Transition to `AWAITING_PLAN_APPROVAL`. Tell developer to review Markdown artifacts & click **Approve & Lock Plan** in the **Dev Helper Workbench** (or confirm in chat). Suggest `/compact` before `/ai-sdlc:deliver`.

## Anti-Rationalization Rules
| Excuse | Rebuttal |
| :--- | :--- |
| "Paste raw build/Snyk logs to save a script call." | Always use `det-digest.mjs`; raw logs waste thousands of tokens and degrade reasoning. |
| "Skip brainstorming and guess ambiguous specs." | Ask 1-2 crisp questions upfront; guessing creates costly mid-build rework loops. |
| "Try to code around AUTH_SESSION_EXPIRED." | Expired staging SSO is never an app bug; pause cleanly and prompt `auth-capture.mjs`. |

---
name: start
description: "Autopilot Verb 1 for interactive brainstorming, mode-adaptive Markdown discovery (enterprise, mvp-poc, migration, or brownfield Jira plus Figma), impacted files, Mermaid flows, subtasks, PERT estimation, and Checkpoint 1."
---

# Autopilot Verb 1: Start (`/ai-sdlc:start`)
- **Upstream Playbook References (when installed in `.ai-sdlc/vendor-skills/`):** `interview-me`, `grill-with-docs`, `spec-driven-development`, `improve-codebase-architecture`, `to-tickets`, `angular-new-app` (for new Angular apps).
1. **Run Zero-Token Scan:** `node "${CLAUDE_PLUGIN_ROOT}/scripts/det-scan.mjs"` to detect registered repos and stacks.
2. **Stage 1 — Interactive Brainstorm (`BRAINSTORMING`):**
   - Ask **1-2 focused questions at a time** with concrete options + recommended default until scope, stack, cloud preference (`none | single-cloud | multi-cloud`), and constraints are crystal clear. Update `GLOSSARY.md` inline.
   - For **Brownfield Jira + Figma**: fetch Jira Epic/Story via Jira MCP, read `.ai-sdlc/inputs/figma/`, and perform codebase delta analysis.
3. **Initialize Ledger:** `audit-engine.mjs init --mode "<enterprise|mvp-poc|migration|brownfield-jira>" --title "..." --repos "..."`
4. **Generate Human + Agent Markdown Artifacts** under `.ai-sdlc/runs/<runId>/discovery/`:
   - **`enterprise`:** `01-prd-and-domains.md`, `02-flows-mermaid.md` (User, Functional, Data), `03-architecture-and-folders.md`, `04-data-and-schemas.md` (Entities + ERD), `05-task-map-and-setup.md` (Local-first Docker/env setup).
   - **`mvp-poc`:** Lean 3-file draft prioritizing open-source, local-first setup with clean scale-up seams.
   - **`migration`:** Adds `06-migration-analysis.md` (cross-repo legacy audit, breaking APIs, stack cutover & rollback).
   - **Conditional:** `07-cloud-strategy-adr.md` (`policies/common/cloud-decision-rubric.md`) and non-forced `08-ai-opportunities.md` (`policies/common/ai-value-filter.md`).
5. **Final Plan (`plan/final-implementation-plan.md`):**
   - Record parent ticket & ACs (`record-ticket`), gaps, dependencies, solution + `impactedFiles[]` + Dev Review Mermaid flow (`record-analysis`), freeze contracts (`plan/contracts/`), create Jira/GitHub/Local subtasks mapped to ACs with PERT estimates (`record-subtask`), and set total estimate (`set-estimate`).
6. **Checkpoint 1:** Transition to `AWAITING_PLAN_APPROVAL`. Direct human to review Markdown docs & click **Approve & Lock Plan** in Dev Helper Workbench. Suggest `/compact` before `/ai-sdlc:deliver`.

## Anti-Rationalization Rules
| Excuse | Rebuttal |
| :--- | :--- |
| "Paste raw build/Snyk logs to save a script call." | Always use `det-digest.mjs`; raw logs waste thousands of tokens and degrade reasoning. |
| "Skip brainstorming and guess ambiguous specs." | Ask 1-2 crisp questions upfront; guessing creates costly mid-build rework loops. |
| "Try to code around AUTH_SESSION_EXPIRED." | Expired staging SSO is never an app bug; pause cleanly and prompt `auth-capture.mjs`. |

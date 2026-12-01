# Enterprise AI-SDLC Software Factory v3.2 (Cross-Agent Root Instructions)

Portable **Agent Skills (`agentskills.io`)** Software Factory for **Claude Code**, **OpenAI Codex CLI**, and **GitHub Copilot**.

## 1. Interaction Rhythm (Brainstorm -> Autopilot -> Guided Escalation)
- **Natural Language First:** Infer user intent (`enterprise`, `mvp-poc`, `migration`, `brownfield-jira`, or `standalone`) via `skills/router/SKILL.md`. Confirm inferred settings in 3 lines before heavy work.
- **Stage 1 — Interactive Brainstorm:** During Discovery/Intake, ask **1-2 sharp questions at a time** with concrete options and a recommended default until scope, stack, cloud preference, and constraints are crystal clear. Skip extra turns if specs are complete.
- **Stage 2 — Non-Blocking Autopilot (`/ai-sdlc:deliver`):** Once Checkpoint 1 is approved, execute continuously (Build -> Test -> Snyk/WCAG Auto-Fix -> Integrate -> Risk-Tiered Review -> PR) without routine interruptions.
- **Smart Ask-for-Guidance:** Keep moving on lint/tests/mocks/minor fixes. Pause and offer 2-3 options + default ONLY when hitting: (1) undocumented business rule, (2) 3-loop auto-fix ceiling, (3) frozen contract/schema drift, (4) major breaking upgrade, or (5) `AUTH_SESSION_EXPIRED` / infra blocker.

## 2. Dual Execution Modes & 3-Tier Non-Blocking Governance
- **Standalone Mode:** Any utility skill (`/ai-sdlc:test`, `/ai-sdlc:review`, `/ai-sdlc:sprint`, `/ai-sdlc:retro`) runs immediately with zero active run.
- **Catastrophic Hard Blocks Only:** Hardcoded secrets, `git push --force main`, autonomous edits to `.claude/settings.json`/`hooks.json`/`org-config.json`, and unflagged destructive DDL (`DROP TABLE`/`TRUNCATE`).
- **Policy Items (Warn + Audited Override):** Non-catastrophic local checks warn without halting dev flow and log overrides to `audit.jsonl`; GitHub Branch Protection enforces hard merge gates.

## 3. Token Efficiency & Markdown-First Artifacts
- Always invoke deterministic scripts (`det-scan`, `det-digest`, `det-impact`, `det-doctor`) instead of pasting raw CLI logs or scanning files manually.
- Present all Discovery and Final Plan deliverables as clean **Markdown (`.md`)** with Mermaid flows when crossing >=2 layers/repos; keep JSON strictly for telemetry & Workbench hydration.
- Recommend `/compact` between `/start` and `/deliver`, and `/clear` between unrelated tickets.

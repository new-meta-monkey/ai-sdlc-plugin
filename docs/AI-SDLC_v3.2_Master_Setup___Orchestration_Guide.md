# Enterprise AI-SDLC Software Factory v3.2 — Master Reference, Setup & Orchestration Guide

This master document is the single source of truth for deploying, configuring, and operating the **AI-SDLC Software Factory v3.2** across **Claude Code**, **OpenAI Codex CLI**, and **GitHub Copilot** using only **GitHub**, **GitHub MCP**, and **Jira MCP**.

---

## 1. System Topology & Complete 3-ZIP Inventory

The platform is cleanly separated into **three core ZIP bundles** (plus one optional stack-extension ZIP) mapped to three distinct repository roles so product repositories stay clean, governance cannot be bypassed, and team telemetry never suffers Git merge conflicts.

| Bundle ZIP | Target GitHub Repository | Core Responsibility |
| :--- | :--- | :--- |
| **1. `ai-sdlc-factory-v3.2.zip`** *(92 files)* | `<org>/ai-sdlc-plugin` | **Control Plane & Dev Runtime:** Cross-agent plugin (Claude/Codex/Copilot), 10 skills, 5 review personas, 9 native hooks, zero-token deterministic scripts, 4-layer policies, and the local **Dev Helper Workbench UI**. |
| **2. `ai-sdlc-audit-hub-v3.2.zip`** *(21 files)* | `<org>/ai-sdlc-audit-hub` | **Telemetry & Config Hub:** Scheduled 30-min team consolidator, SHA-256 chain verifier, quarterly sharding, org/project Config Studio, clickable **Ticket Trace Drawer**, and **Tool Improvement Analytics**. |
| **3. `ai-sdlc-github-pr-gates-v3.2.zip`** *(13 files)* | `<org>/ai-sdlc-plugin` + **All Product Repos** | **Server-Side Merge Perimeter:** Node 24 (`@v7`/`@v6`) reusable PR governance workflow, 15-line stack callers, `install-pr-gate.mjs` installer, `CODEOWNERS`, Org Rulesets, and Audit Hub `@v7` workflow patch. |
| *(Optional)* `ai-sdlc-be-test-and-constraints.zip` *(8 files)* | Plugin Repo + Product Repos | **Extension Pack:** Ready-to-drop `CONSTRAINTS.md` templates (Spring Boot, .NET, Angular, React) + `/ai-sdlc:be-contract-load-test` skill & `be-test-strategist` persona. |

```text
┌──────────────────────────────────────┐     ┌─────────────────────────────────────────┐
│  1. <org>/ai-sdlc-plugin (@v3.2.0)   │     │  2. <org>/ai-sdlc-audit-hub             │
│  • ai-sdlc-factory-v3.2.zip          │     │  • ai-sdlc-audit-hub-v3.2.zip           │
│  • reusable-pr-governance.yml        │     │  • org-config.json / model-pricing.json │
│  • 10 Skills + 5 Personas + Policies │     │  • pipeline-phases.json                 │
│  • Claude / Codex / Copilot Adapters │     │  • projects/<proj>/project-config.json  │
└──────────────────┬───────────────────┘     │  • sync/<proj>/<dev> -> main (every 30m)│
                   │                         │  • 7-Tab Executive & Tool Insights UI   │
     Installed via │ Marketplace /           └────────────────────▲────────────────────┘
     --plugin-dir  │ launch-agent.mjs                             │ Detached Shadow Clone
                   ▼                                              │ (Zero Merge Conflicts)
┌─────────────────────────────────────────────────────────────────┴────────────────────┐
│  3. Developer Virtual Multi-Repo Workspace (~/workspaces/<project>/)                 │
│  • .ai-sdlc/workspace.json + <project>.code-workspace (links separate local repos)   │
│  • Dev Helper Workbench (http://127.0.0.1:8080) — Markdown Docs + 1-Click Gates      │
│  • Product Repos (Spring Boot, .NET, Angular, React, SQL DB, QA Playwright)          │
│    protected on GitHub main/master via ai-sdlc-github-pr-gates-v3.2.zip              │
└──────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Detailed Contents of Each ZIP Bundle

### Bundle 1: `ai-sdlc-factory-v3.2.zip` (Control Plane & Developer Engine)
* **Plugin & Cross-Agent Root:**
  * `.claude-plugin/plugin.json` & `marketplace.json` — Claude Code plugin manifest.
  * `AGENTS.md` — `<150`-line cache-friendly cross-agent root instructions (shared by Claude, Codex, Copilot).
  * `hooks/hooks.json` — 9 native Claude Code hooks: `SessionStart` (`startup|resume|compact`), `DirectoryAdded`, `UserPromptSubmit`, `PreToolUse`, `PostToolBatch`, `SubagentStart`, `SubagentStop`, `PreCompact`, `Stop`, `StopFailure`, `SessionEnd`.
  * `adapters/codex/` & `adapters/copilot/` — Pre-compiled hooks and persona files (`.toml` for Codex, `.agent.md` + `copilot-instructions.md` for Copilot).
* **10 Portable Skills (`skills/`):**
  * **3 Autopilot Verbs:** `start` (Brainstorm → Discovery/Intake → Final Plan → Checkpoint 1), `deliver` (Claim → TDD Build → Test/Snyk/WCAG Auto-Fix → Custom Backend Testing → Integration → Risk-Tiered Review → PR → Checkpoint 2), `ship` (DAG Merge → Close Tickets → Seal Ledger → Detached Sync → Retro).
  * **7 Standalone Utilities:** `router` (Natural-language intent compiler), `setup` (Multi-repo workspace + Preflight Doctor), `sprint` (Agile backlog/sprints + clash-free Jira SSoT), `test`, `review`, `retro`, `sync`.
* **Deterministic Zero-Token Scripts (`scripts/`):**
  * `det-workspace.mjs` — Registers separate local repos into `.ai-sdlc/workspace.json` + generates IDE `<project>.code-workspace`.
  * `launch-agent.mjs` — Launches Claude Code with `--plugin-dir` and `--add-dir` for every registered repo automatically.
  * `det-doctor.mjs` — Stack-aware preflight check (Node, Git, active stack CLIs, Snyk hybrid fallback, MCP config, E2E SSO TTL; 4h cache).
  * `det-scan.mjs`, `det-impact.mjs` (blast-radius `impactedFiles[]` + Low/Med/High risk routing), `det-digest.mjs` (90% log compression + `AUTH_SESSION_EXPIRED` detection).
  * `auth-capture.mjs` — One-time headed Chromium SSO/MFA capture to `.ai-sdlc/auth/<env>.storageState.json` (`0600`, gitignored).
  * `audit-engine.mjs`, `cost-tracker.mjs`, `gate-guard.mjs`, `redact.mjs`, `agile-engine.mjs`, `sync-daemon.mjs`, `serve-workbench.mjs`, `build-adapters.mjs`, `eval-plugin.mjs`.
* **4-Layer Policies, Roles, Stacks & Workbench:**
  * `policies/common/` (`estimation-rubric.md`, `security-snyk.md`, `cloud-decision-rubric.md`, `ai-value-filter.md`, `anti-rationalization-core.md`) & `policies/domains/` (`frontend-common.md` WCAG 2.2 AA, `backend-common.md` OWASP, `database-common.md` Expand/Contract DDL, `qa-common.md`).
  * `roles/` (`engineering`, `po`, `ba`, `db`, `qa`) & `stacks/` (`spring-boot`, `dotnet`, `angular`, `react`, `sql-db`, `qa-playwright`).
  * `workbench/index.html` — Local interactive **Dev Helper Workbench** (7-step phase reviewer, Markdown doc viewer, 1-click Checkpoint 1 & 2 approvals/waivers).

### Bundle 2: `ai-sdlc-audit-hub-v3.2.zip` (Central Telemetry & Config Hub)
* **GitHub Actions Automation (`.github/workflows/`):**
  * `consolidate-sync.yml` — Scheduled every 30 minutes (+ manual `workflow_dispatch`); pulls strictly owned `telemetry/org/*/project/<project>/dev/<dev>/*` paths from `sync/<project>/<dev>` branches, runs strict SHA-256 verification, commits with `[skip ci]`, and publishes GitHub Pages.
  * `pr-telemetry-guard.yml` — Blocks deleting telemetry or modifying sealed `metrics.json` without `[ADMIN-REPAIR]`.
* **Shared Org & Project Control Plane:**
  * `org-config.json` (locked gates, blended hourly rate, privacy toggle), `model-pricing.json` (late-2026 Claude/Codex/Copilot token rates), `pipeline-phases.json` (schema-driven phase registry including optional `BACKEND_TESTING`).
  * `projects/orders-platform/` — Starter project config, shared `CONSTRAINTS.md`, `GLOSSARY.md`, `contracts/`, and native `agile/` store (`backlog.json`, `sprints.json`, `ticket-map.json`).
* **Local / Pages 7-Tab Dashboard & Scripts (`dashboard/`, `scripts/`):**
  * `scripts/verify-hub.mjs`, `scripts/aggregate-telemetry.mjs` (multi-level rollup + quarterly shards `dashboard/data/quarters/<YYYY-QN>.json`), `scripts/serve-dashboard.mjs` (zero-dep local server + Config Studio API).
  * `dashboard/index.html` — 7 tabs: **Executive Overview** (with clickable **Ticket Trace Drawer**), **Cost & ROI (Model/Skill/Phase)**, **Delivery Start → End**, **Tool Improvement Analytics**, **Agile Sprints & WIP**, **Standalone Skills**, and **Multi-Project Config Studio**.

### Bundle 3: `ai-sdlc-github-pr-gates-v3.2.zip` (Server-Side PR Merge Protection)
* **Central Reusable Gate (`central-plugin-repo/.github/workflows/reusable-pr-governance.yml`):**
  * Upgraded to **Node 24 action runtimes** (`checkout@v7`, `setup-node@v7` Node 24, `setup-java@v6`, `setup-dotnet@v6` .NET 10 LTS, `snyk/actions/setup@master`).
  * Enforces: Ticket ref, Secret & Governance Tamper scan (mirroring `redact.mjs`), Stack Build/Lint/Tests/WCAG a11y, Snyk SCA + SAST, Flyway `U__` + EF Core `Down()` rollback check, optional `require-be-contract-test`, and a single anti-skip-bypass **`governance-verdict`** job (`if: always()`).
  * Supports `governance-profile: enterprise | fast-track-poc`.
* **Product Repo Callers & Installer:**
  * `product-repo-callers/<stack>/.github/workflows/ai-sdlc-gate.yml` (6 stacks pinned to `@v3.2.0` with `pull_request` + `merge_group` triggers and zero `paths:` filters).
  * `scripts/install-pr-gate.mjs` — 1-command installer that copies the right caller and `CODEOWNERS` into any product repo without hunting for hidden `.github/` folders.
  * `github-ruleset-template/org-main-protection-ruleset.json` & `CODEOWNERS.example`.
  * `audit-hub-actions-v7-patch/.github/workflows/*.yml` — Drop-in `@v7` / Node 24 upgrade for the Audit Hub workflows.

---

## 3. Step-by-Step Setup Runbook (All 4 Layers)

### Phase A: Set Up `<org>/ai-sdlc-plugin` (10 Minutes, One-Time)
1. Create private GitHub repo `<org>/ai-sdlc-plugin` and unzip **`ai-sdlc-factory-v3.2.zip`** into it.
2. Copy `central-plugin-repo/.github/workflows/reusable-pr-governance.yml` from **`ai-sdlc-github-pr-gates-v3.2.zip`** into `<org>/ai-sdlc-plugin/.github/workflows/`.
3. *(Optional)* Copy the Backend Testing skill and persona from `ai-sdlc-be-test-and-constraints.zip` into `skills/` and `core/personas/`, then run `node scripts/build-adapters.mjs`.
4. Validate and tag release `v3.2.0`:
   ```bash
   node scripts/eval-plugin.mjs
   claude plugin validate .
   git init -b main && git add . && git commit -m "chore: release AI-SDLC v3.2.0"
   git remote add origin https://github.com/<org>/ai-sdlc-plugin.git
   git push -u origin main && git tag v3.2.0 && git push origin v3.2.0
   ```

### Phase B: Set Up `<org>/ai-sdlc-audit-hub` (10 Minutes, One-Time)
1. Create private GitHub repo `<org>/ai-sdlc-audit-hub` and unzip **`ai-sdlc-audit-hub-v3.2.zip`** into it.
2. Apply the Node 24 `@v7` workflow patch from `ai-sdlc-github-pr-gates-v3.2.zip`:
   ```bash
   cp /path/to/ai-sdlc-github-pr-gates-v3.2/audit-hub-actions-v7-patch/.github/workflows/*.yml ./.github/workflows/
   ```
3. Replace `acme-corp` / `YOUR-ORG` in `org-config.json`, `.github/CODEOWNERS`, and `projects/orders-platform/project-config.json` (rename the project folder to your project slug).
4. Verify and push to **`main`** (cron schedules only execute from the default branch):
   ```bash
   node scripts/verify-hub.mjs --strict true
   git init -b main && git add . && git commit -m "chore: bootstrap AI-SDLC Audit Hub v3.2"
   git remote add origin https://github.com/<org>/ai-sdlc-audit-hub.git
   git push -u origin main
   ```
5. In GitHub repo settings:
   * **Settings → Actions → General → Workflow permissions:** Enable **Read and write permissions**.
   * **Actions → Periodic Team Telemetry Consolidation → Run workflow:** Trigger once manually to prime `dashboard/data/summary.json`.
   * *(Optional)* **Settings → Pages → Source: GitHub Actions**.
   * Protect `main` so developers push only to `sync/<project>/<dev>` branches.

### Phase C: Protect Product Repos With Server-Side PR Gates (3 Minutes / Repo)
1. Add org-level Actions secret `SNYK_TOKEN` under **Org Settings → Secrets and variables → Actions**. Optional: without it the Snyk gate is waived as NOT TESTED (warning, non-blocking); with it, only Critical findings block the PR and High and below warn.
2. Run the 1-command installer from `ai-sdlc-github-pr-gates-v3.2/` for each product repository:
   ```bash
   node scripts/install-pr-gate.mjs --stack spring-boot --org <org> --target ../orders-api --be-contract-test
   node scripts/install-pr-gate.mjs --stack dotnet      --org <org> --target ../billing-api --be-contract-test
   node scripts/install-pr-gate.mjs --stack angular     --org <org> --target ../orders-web
   node scripts/install-pr-gate.mjs --stack react       --org <org> --target ../demo-ui --profile fast-track-poc
   node scripts/install-pr-gate.mjs --stack sql-db      --org <org> --target ../orders-db
   ```
3. Import `github-ruleset-template/org-main-protection-ruleset.json` under **Org Settings → Repository → Rulesets**. Every repo enforces the single required status check: **`enforce / AI-SDLC Governance Verdict`**.

### Phase D: Developer Machine & Virtual Multi-Repo Workspace (5 Minutes / Dev)
1. Ensure Node.js `>= 20`, Git (`user.name` & `user.email`), and **GitHub MCP** (+ **Jira MCP** if using Jira) are configured.
2. Link separate local repos into a virtual multi-repo workspace (zero monorepo merge, zero manual IDE wiring):
   ```bash
   mkdir -p ~/workspaces/orders-platform && cd ~/workspaces/orders-platform

   # Generates .ai-sdlc/workspace.json + orders-platform.code-workspace
   node /path/to/ai-sdlc-plugin/scripts/det-workspace.mjs init \
     --name orders-platform ~/repos/orders-db ~/repos/orders-api ~/repos/orders-web

   # Run stack-aware Preflight Doctor (<1.5s, 4h cache)
   node /path/to/ai-sdlc-plugin/scripts/det-doctor.mjs --force

   # Pull org-config, project-config, model-pricing, CONSTRAINTS.md & GLOSSARY.md from Audit Hub
   node /path/to/ai-sdlc-plugin/scripts/sync-daemon.mjs --mode pull --workspace .
   ```
3. Launch the cross-repo agent and the interactive **Dev Helper Workbench**:
   ```bash
   # Terminal 1: Auto-passes --plugin-dir and --add-dir for every registered repo
   node /path/to/ai-sdlc-plugin/scripts/launch-agent.mjs

   # Terminal 2: Opens local Dev Helper Workbench (http://127.0.0.1:8080)
   node /path/to/ai-sdlc-plugin/scripts/serve-workbench.mjs --port 8080 --workspace .
   ```
4. *(If testing against staging behind corporate SSO/MFA)* Capture session once per shift:
   ```bash
   node /path/to/ai-sdlc-plugin/scripts/auth-capture.mjs --env staging --url https://staging.app.internal --ttl-hours 8
   ```

---

## 4. End-to-End Orchestration & Daily Usage Playbook

### Natural Language First (Zero Flag Memorization)
Speak naturally—`skills/router/SKILL.md` infers the mode and displays a 3-line Confirmation Card before starting:
* **Local-First POC / Demo / MVP:** *"I need a quick POC for an inventory tracker using React and Postgres."* → Activates `fast-track-poc`, open-source local-first Docker setup, and lean 3-file Markdown discovery docs.
* **Enterprise Greenfield:** *"Start a new enterprise orders platform with Spring Boot, Angular, Postgres, and AWS cloud options."* → Runs 1–2 question Brainstorm → generates full Markdown discovery pack (PRD, Mermaid User/Functional/Data flows, folder layout, DB ERD/schemas, local env setup, Cloud 6-axis ADR, non-forced AI filter).
* **Brownfield Jira + Figma:** Drop exported PNG/PDF screens & design tokens into `.ai-sdlc/inputs/figma/`, then say *"Pick up ORD-400 with the Figma designs across orders-api and orders-web."*
* **Standalone Single Skill:** *"Review my current git diff for WCAG and Snyk issues"* or `/ai-sdlc:test` / `/ai-sdlc:review` → Executes immediately with zero active governed run.

### The 3-Verb Autopilot Lifecycle
```text
1. /ai-sdlc:start  (Brainstorm -> Markdown Discovery/Intake -> Final Plan -> Checkpoint 1)
   • Agent asks 1-2 crisp questions at a time until clear, then writes Markdown artifacts.
   • Records Parent Ticket & ACs, Gaps, Dependencies, Solution + Impacted Files, Mermaid flow,
     frozen OpenAPI/DB contracts, and Jira/GitHub/Local Subtasks with PERT estimates.
   • Human reviews in Dev Helper Workbench -> clicks [Approve & Lock Plan] -> runs /compact.

2. /ai-sdlc:deliver [TICKET-ID]  (Non-Blocking Autonomous Execution -> Checkpoint 2)
   • Claims subtask; builds in TDD slices (BE vs frozen OpenAPI; FE with MSW mocks + WCAG 2.2 AA;
     DB with expand-and-contract DDL + rollback).
   • Mid-build prompt additions auto-captured (redacted) as separate `scopeDeltaHours`.
   • Runs Tests + Hybrid Snyk + WCAG via `det-digest.mjs` (up to 3 autonomous fix loops).
     If staging SSO expires (`AUTH_SESSION_EXPIRED`), pauses cleanly for 1-click refresh.
   • Runs optional `BACKEND_TESTING` & `INTEGRATING` (live BE/DB + Playwright E2E).
   • Runs `det-impact.mjs` risk-tiered review (0 subagents Low, 2 Medium, full panel High) -> opens PRs.
   • Human reviews PR Decision Card in Workbench -> clicks [Approve Ship] (or audited waiver).

3. /ai-sdlc:ship  (DAG Merge -> Close Tickets -> Seal SHA-256 -> Detached Sync -> Retro)
   • Merges PRs strictly in DAG order (DB -> BE -> FE -> QA) with `PARTIALLY_SHIPPED` recovery.
   • Closes Jira/GitHub/Local tickets with Start->End lead time, Efficiency %, and Model Cost.
   • Seals SHA-256 `metrics.json`, triggers detached background Hub sync, and outputs `/retro` tips.
```

### Non-Blocking 3-Tier Governance Rules
* **Catastrophic Hard Blocks (Local + GitHub):** Hardcoded secrets, `git push --force main`, autonomous edits to `.claude/settings.json` / `hooks.json` / `org-config.json` / `.github/hooks/`, and unflagged destructive DDL (`DROP TABLE`/`TRUNCATE`).
* **Policy Soft Warnings (Non-Blocking Locally, Hard-Enforced on GitHub PR):** Pre-Gate-1 edits, large-file reads (`>400` lines), open Snyk High/Critical or WCAG Serious/Critical during local dev emit a 1-line `additionalContext` warning and log overrides to `audit.jsonl` without stalling the developer.

---

## 5. Audit Trail, Cost ROI, Team Sync & Local Management Dashboard

* **Dual-Purpose SHA-256 Ledger (`~15–25` compact semantic lines/run):**
  * **Management Showcase:** Locked Base Hours + Mid-Build Scope Delta, AI Active Time (paused automatically on `Stop`/`StopFailure`/`SessionEnd` to prevent overnight inflation), Human Review Time, Calendar Lead Time (`deliveryStartedAt -> deliveryEndedAt`), Capacity & Flow Efficiency %, and Model/Skill/Phase Cost ROI.
  * **Tool Improvement Analytics:** Remediation loop root causes, Policy Warn Override heatmap, Spec-Gap Ratio, Prompt Cache Hit % (target `>= 65%`), Model Misallocation flags, and Subagent Persona Yield.
* **Zero-Conflict Periodic Team Sync:** `Stop`/`SessionEnd` hooks spawn `sync-daemon.mjs` detached (15-min debounce) pushing only to `sync/<project>/<dev>`. The Audit Hub GitHub Action consolidates every 30 minutes into `main`.
* **Local Offline Leadership Dashboard:**
  ```bash
  cd /path/to/ai-sdlc-audit-hub
  git pull origin main
  node scripts/serve-dashboard.mjs --port 8080
  # Open http://127.0.0.1:8080
  ```

---

## 6. Autonomy Graduation (80% AI / 20% Human) & Zero-Core-Edit Extensibility

### Gradual Autonomy Roadmap (`autonomyLevel` in Config Studio)
1. **`L1-guided` (Weeks 1–4, ~55/45):** Calibrate PERT baselines (`<20%` variance) and stabilize deterministic build/test scripts.
2. **`L2-autopilot` (Months 2–3, ~70/30):** Continuous `/deliver` loop; humans focus strictly on Checkpoints 1 & 2 (`>85%` first-pass CI green).
3. **`L3-risk-tiered` (Month 4+, ~80/20):** Low-risk tickets fast-track Checkpoint 1 with a 2-minute Decision Card sign-off at Checkpoint 2; High-risk tickets retain full dual-gate review.

### Extending Without Touching Core Scripts
* **Custom Phase (e.g., `BACKEND_TESTING`, `PERF_LOAD_TEST`):** Add an entry to `pipeline-phases.json` -> call `audit-engine.mjs phase <ID>` and `record-phase-trace <ID>` -> costs and timelines render automatically.
* **New Skill:** Drop `skills/<name>/SKILL.md` (with standalone fallback + Anti-Rationalization table).
* **New Persona:** Drop `core/personas/<id>.json` and run `node scripts/build-adapters.mjs` to auto-compile Claude, Codex, and Copilot agents.
* **New Stack or Role:** Drop `stacks/<id>/{stack.json, standards.md}` or `roles/<id>/{role.json, guide.md}` and validate with `node scripts/eval-plugin.mjs`.
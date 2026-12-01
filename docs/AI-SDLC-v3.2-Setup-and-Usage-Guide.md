# Enterprise AI-SDLC Software Factory v3.2 — Complete Layer-by-Layer Setup & Usage Guide

This guide covers end-to-end deployment, developer onboarding, daily autopilot usage, management reporting, and zero-core-edit extensibility across the three v3.2 bundles:

1. **`ai-sdlc-factory-v3.2.zip`** -> Central Plugin & Dev Workbench (`<org>/ai-sdlc-plugin`)
2. **`ai-sdlc-audit-hub-v3.2.zip`** -> Scheduled Team Sync, Config Studio & Executive Hub (`<org>/ai-sdlc-audit-hub`)
3. **`ai-sdlc-github-pr-gates.zip`** -> Server-Side PR Merge Protection & Org Rulesets (Product Repos)

---

## Architecture Topology (3-Repository Enterprise Model)

```text
┌─────────────────────────────────────┐     ┌────────────────────────────────────────┐
│  1. <org>/ai-sdlc-plugin (v3.2.0)   │     │  2. <org>/ai-sdlc-audit-hub            │
│  • Claude/Codex/Copilot Plugin      │     │  • org-config.json / model-pricing.json│
│  • 10 Skills + 5 Review Personas    │     │  • pipeline-phases.json                │
│  • 4-Layer Policies + Stack Specs   │     │  • projects/<proj>/project-config.json │
│  • Reusable PR Governance Workflow  │     │  • sync/<project>/<dev> -> main (30m)  │
└──────────────────┬──────────────────┘     │  • Executive & Tool Insights Dashboard │
                   │                        └───────────────────▲────────────────────┘
     Installed via │ Marketplace / --plugin-dir                 │ Detached Shadow Clone
                   ▼                                            │ (Zero Merge Conflicts)
┌───────────────────────────────────────────────────────────────┴────────────────────┐
│  3. Developer Virtual Multi-Repo Workspace (~/workspaces/<project>/)               │
│  • .ai-sdlc/workspace.json + <project>.code-workspace (links separate local repos) │
│  • Dev Helper Workbench (http://127.0.0.1:8080) — Markdown review + 1-click Gates  │
│  • Product Repos (Spring Boot, .NET, Angular, React, SQL DB, QA Playwright)        │
│    protected on GitHub main/master by 15-line caller -> reusable-pr-governance.yml │
└────────────────────────────────────────────────────────────────────────────────────┘
```

---

## Layer 1: Control Plane Setup (`<org>/ai-sdlc-plugin`)

**Owner:** Platform Architecture / DevEx Team (One-time setup, ~10 minutes)

### 1.1 Create & Validate the Plugin Repository
1. Create a private GitHub repository named `<org>/ai-sdlc-plugin`.
2. Unzip `ai-sdlc-factory-v3.2.zip` into the repository root.
3. Also copy `central-plugin-repo/.github/workflows/reusable-pr-governance.yml` from `ai-sdlc-github-pr-gates.zip` into `.github/workflows/reusable-pr-governance.yml` (note: `.github/` is a hidden directory in Finder/Explorer).
4. Validate schemas, skill frontmatter, Anti-Rationalization tables, and the `<150`-line `AGENTS.md` cache budget:
   ```bash
   node scripts/eval-plugin.mjs
   claude plugin validate .
   ```
5. Commit, push, and tag a semantic release so product repos and developer machines pin to an immutable version:
   ```bash
   git init -b main
   git add .
   git commit -m "chore: release AI-SDLC Software Factory v3.2.0"
   git remote add origin https://github.com/<org>/ai-sdlc-plugin.git
   git push -u origin main
   git tag v3.2.0
   git push origin v3.2.0
   ```

### 1.2 Multi-Agent Distribution
- **Claude Code:** Teams register `<org>/ai-sdlc-plugin` via `.claude-plugin/marketplace.json` or test locally with `claude --plugin-dir /path/to/ai-sdlc-factory-v3.2` (or via `scripts/launch-agent.mjs`).
- **OpenAI Codex CLI:** Copy `AGENTS.md`, `skills/`, `scripts/`, `adapters/codex/hooks.json`, and `adapters/codex/agents/*.toml` into the workspace `.codex/` configuration.
- **GitHub Copilot:** Copy `AGENTS.md`, `skills/`, `scripts/`, and `adapters/copilot/.github/*` (`copilot-instructions.md`, `hooks/ai-sdlc.json`, `agents/*.agent.md`) into the workspace.
- Whenever you add or edit a review persona under `core/personas/*.json`, re-run `node scripts/build-adapters.mjs` to recompile all three host formats from a single source of truth.

---

## Layer 2: Central Audit Hub Setup (`<org>/ai-sdlc-audit-hub`)

**Owner:** Platform Architecture / Engineering Leadership (~10 minutes)

### 2.1 Bootstrap the Telemetry & Config Hub
1. Create a private GitHub repository named `<org>/ai-sdlc-audit-hub`.
2. Unzip `ai-sdlc-audit-hub-v3.2.zip` into the repository root (ensure hidden `.github/` files are included).
3. Replace placeholder org/team names in:
   - `org-config.json` -> set `"org"`, `"blendedEngineerHourlyRateUsd"`, and `"anonymizeDevInExecutiveView"`.
   - `.github/CODEOWNERS` -> replace `@YOUR-ORG/...` with your real GitHub teams.
   - `projects/orders-platform/project-config.json` -> rename folder to your project slug and configure `deliveryMode` (`agile` or `one-go`), `governanceProfile` (`enterprise` or `fast-track-poc`), `autonomyLevel` (`L1-guided`, `L2-autopilot`, `L3-risk-tiered`), `ticketProvider` (`github-issues`, `jira`, `local`), `auditHub.repo`, and `repos[]`.
4. Verify schemas locally and push to `main`:
   ```bash
   node scripts/verify-hub.mjs --strict true
   git init -b main
   git add .
   git commit -m "chore: bootstrap AI-SDLC Audit Hub v3.2"
   git remote add origin https://github.com/<org>/ai-sdlc-audit-hub.git
   git push -u origin main
   ```

### 2.2 Enable Scheduled Consolidation & Branch Protection
1. **GitHub Actions Permissions:** Under **Settings -> Actions -> General -> Workflow permissions**, allow **Read and write permissions** (required for `consolidate-sync.yml` to commit consolidated telemetry to `main`).
2. **Prime the Schedule:** Open **Actions -> Periodic Team Telemetry Consolidation & Dashboard Publish (v3.2) -> Run workflow** once manually. The 30-minute cron runs automatically from `main` thereafter.
3. **GitHub Pages (Optional):** Under **Settings -> Pages**, choose **Source: GitHub Actions** for hosted leadership access.
4. **Branch Protection on `main`:** Restrict direct pushes to `main` so developers push exclusively to `sync/<project>/<dev>` branches, while the GitHub Action imports strictly owned developer partitions (`telemetry/org/*/project/<project>/dev/<dev>/*`), verifies every SHA-256 chain, builds quarterly shards, and updates `dashboard/data/summary.json`.

### 2.3 Running the Management Dashboard & Multi-Project Config Studio Offline / Locally
If GitHub Pages is disabled behind corporate firewalls, any manager or Tech Lead can run the full 7-tab dashboard locally with zero dependencies:
```bash
git clone https://github.com/<org>/ai-sdlc-audit-hub.git
cd ai-sdlc-audit-hub
git pull origin main
node scripts/serve-dashboard.mjs --port 8080
# Open http://127.0.0.1:8080
```
- **Click any row** in **Verified Governed Runs** to open the **Ticket Trace Drawer** (Parent ACs, Gaps, Dependencies, Solution + Impacted Files, Mermaid flow, Subtasks + PERT, Mid-Build Prompt Additions, Minimal Phase Traces).
- Use **Tab 7 (Config Studio)** to onboard new projects or change mid-run variables (`deliveryMode`, `governanceProfile`, `autonomyLevel`, sprint length, hourly rate). Saving auto-bumps `configVersion`; commit & push to `main` and every developer automatically pulls the updated config on their next `SessionStart`.

---

## Layer 3: Server-Side PR Governance on Product Repos

**Owner:** Repo Maintainers / Tech Leads (~3 minutes per repo)

Local agent hooks (`gate-guard.mjs`) stay intentionally non-blocking for policy items to protect developer flow. This layer mirrors those rules as a hard merge perimeter on GitHub `main`/`master`.

1. **Configure Org Secret:** Under GitHub **Org Settings -> Secrets and variables -> Actions**, add `SNYK_TOKEN` (used by `snyk test` SCA and `snyk code test` SAST). The secret is optional: without it the Snyk gate is waived as NOT TESTED (warning, non-blocking). With it, only Critical findings block the PR; High and below warn.
2. **Drop the 15-Line Caller into Each Product Repo:** From `ai-sdlc-github-pr-gates.zip`, copy the stack-matched file (remember to show hidden `.github/` folders first):
   - `product-repo-callers/<stack>/.github/workflows/ai-sdlc-gate.yml` -> `<repo>/.github/workflows/ai-sdlc-gate.yml`
   - Replace `YOUR-ORG` with your GitHub organization name and pin `@v3.2.0`.
   - Never add `paths:` filters to `ai-sdlc-gate.yml` (path-skipped required workflows remain permanently Pending).
3. **Add `CODEOWNERS`:** Copy `github-ruleset-template/CODEOWNERS.example` to `<repo>/.github/CODEOWNERS` to protect `.github/workflows/ai-sdlc-gate.yml`, hooks, `CONSTRAINTS.md`, and `contracts/`.
4. **Apply One Org Ruleset:** Import `github-ruleset-template/org-main-protection-ruleset.json` under **Org Settings -> Repository -> Rulesets**. Because `governance-verdict` runs with `if: always()`, every repo regardless of stack needs only **one** required check: `enforce / AI-SDLC Governance Verdict`.
5. **Audited Emergency Waivers (PR Body Tags):**
   - `[WAIVE-SNYK: <Jira-Ticket-ID & Risk Sign-off>]`
   - `[WAIVE-DB-ROLLBACK: <Justification>]`
   - `[EXPAND-CONTRACT-PHASE-2]` (for planned Phase-2 legacy drops)
   - `[GOVERNANCE-APPROVED]` (when Platform Architecture approves edits to CI/hook files)

---

## Layer 4: Developer Workspace, Preflight Doctor & E2E SSO Auth

**Owner:** Every Project Member (One-time setup per project, ~5 minutes)

### 4.1 Prerequisites & MCP Authentication
- **Required:** Node.js `>= 20`, Git (`git config user.name` and `git config user.email` set).
- **MCP Servers:** Configure **GitHub MCP** (and **Jira MCP** if your project uses Jira) in `~/.claude.json` or `.mcp.json` (or `.vscode/mcp.json` for Copilot).
- **Optional Local CLIs:** `snyk` (auto-degrades to GitHub CI hybrid check if missing), `gh`, plus only the runtimes for your active stacks (`java`, `dotnet`, `npm`, `playwright`).

### 4.2 Virtual Multi-Repo Workspace Setup (No Monorepo Merge Needed)
If you have 3+ separate Git repos in different folders (`~/repos/orders-db`, `~/repos/orders-api`, `~/repos/orders-web`):
```bash
mkdir -p ~/workspaces/orders-platform && cd ~/workspaces/orders-platform

# 1. Register all separate repos into .ai-sdlc/workspace.json + auto-generate orders-platform.code-workspace
node /path/to/ai-sdlc-factory-v3.2/scripts/det-workspace.mjs init \
  --name orders-platform \
  ~/repos/orders-db ~/repos/orders-api ~/repos/orders-web

# 2. Run zero-token stack-aware Preflight Doctor
node /path/to/ai-sdlc-factory-v3.2/scripts/det-doctor.mjs --force

# 3. Copy or sync project-config.json (point auditHub.repo to <org>/ai-sdlc-audit-hub)
#    Once project-config.json exists, pull org configs + CONSTRAINTS.md + GLOSSARY.md:
node /path/to/ai-sdlc-factory-v3.2/scripts/sync-daemon.mjs --mode pull --workspace .
```

### 4.3 Launching the Agent & Dev Helper Workbench
- **Cross-Repo Agent Launch (Zero Manual IDE Setup):**
  ```bash
  node /path/to/ai-sdlc-factory-v3.2/scripts/launch-agent.mjs
  ```
  Reads `.ai-sdlc/workspace.json` and launches Claude Code with `--plugin-dir` and `--add-dir` for every registered repository automatically. (In VS Code, open `orders-platform.code-workspace` for multi-root Copilot/Claude plugin access.)
- **Dev Helper Workbench UI (Keep Open in a Browser Tab):**
  ```bash
  node /path/to/ai-sdlc-factory-v3.2/scripts/serve-workbench.mjs --port 8080 --workspace .
  # Open http://127.0.0.1:8080
  ```

### 4.4 Handling Corporate SSO / MFA in Browser E2E Tests
- **Local Dev (`localhost`):** Use MSW / local Docker mock OIDC — zero manual login.
- **Staging / QA Behind SSO + MFA:** Run once per shift (8h default TTL):
  ```bash
  node /path/to/ai-sdlc-factory-v3.2/scripts/auth-capture.mjs \
    --env staging --url https://staging.your-app.internal --ttl-hours 8
  ```
  Complete SSO/MFA once in the Chromium popup and press Enter. Session state saves to `.ai-sdlc/auth/staging.storageState.json` (gitignored, mode `0600`). If cookies expire mid-run, `det-digest.mjs` classifies it as `AUTH_SESSION_EXPIRED` so the AI pauses cleanly instead of hallucinating code fixes.

### 4.5 Optional OS Periodic Sync (Every 30 Minutes)
Hooks already trigger detached background sync on `Stop` and `SessionEnd` (debounced every 15 mins). For OS-level periodic syncing even while idle:
- **macOS / Linux (`crontab -e`):**
  ```cron
  */30 * * * * /usr/local/bin/node /path/to/ai-sdlc-factory-v3.2/scripts/sync-daemon.mjs --workspace /path/to/workspace >> ~/.ai-sdlc/sync.log 2>&1
  ```
- **Windows (Task Scheduler):** Trigger every 30 minutes running `node.exe C:\path\to\sync-daemon.mjs --workspace C:\path\to\workspace`.

---

## Layer 5: Day-to-Day Operating Playbook

### 5.1 Natural Language First (No Flags Required)
Simply describe your intent — the router infers the right profile and shows a 3-line Confirmation Card before starting:
- **Quick POC / Demo / MVP:** *"I need a local-first POC for an inventory dashboard using React and Postgres."* -> Activates `profile=mvp-poc`, `governance=fast-track-poc`, open-source local-first Docker setup, and lean 3-file Markdown discovery docs.
- **Greenfield Enterprise Project:** *"Start a new enterprise orders platform with Spring Boot, Angular, Postgres, and AWS cloud recommendations."* -> Interactive 1-2 question Brainstorm -> full 5-to-8 file Markdown discovery pack (`PRD`, `Mermaid Flows`, `Folders`, `DB Entities/ERD`, `Task Map & Setup`, `Cloud 6-Axis ADR`, non-forced `AI Opportunities`) + `final-implementation-plan.md`.
- **Brownfield Business Jira + Figma:** Drop exported PNG/PDF screens and design tokens into `.ai-sdlc/inputs/figma/`, then say: *"Pick up ORD-400 with the Figma designs and analyze impacts across orders-api and orders-web."* -> Fetches Jira via Jira MCP, runs `det-scan.mjs` codebase delta, maps gaps, `impactedFiles[]`, Mermaid flow, and subtask PERT estimates.
- **Migration / Stack Modernization:** *"Migrate our legacy .NET 6 API and Angular 14 app to .NET 9 and Angular 19."* -> Adds `06-migration-analysis.md` (breaking changes, strangler boundaries, cutover & rollback plan).
- **Standalone Single Skill (Zero Ceremony):** *"Just review my current git diff for Snyk and WCAG issues"* or `/ai-sdlc:test` or `/ai-sdlc:review` -> Runs immediately with no active governed run and logs lightweight ad-hoc telemetry.

### 5.2 The 3-Verb Governed Autopilot Flow
1. **`/ai-sdlc:start`** -> Interactive Brainstorm -> Markdown Discovery + Final Implementation Plan + Frozen Contracts + Jira/GitHub/Local Subtasks -> Pauses at **Checkpoint 1**.
   - Open **Dev Helper Workbench** (`http://127.0.0.1:8080`) -> Review Markdown docs, Gaps, Impacted Files, Mermaid flow, and Subtask PERT estimates -> Click **Approve & Lock Plan** (optionally override base hours).
   - Run `/compact` to keep context crisp and prompt-cache efficient.
2. **`/ai-sdlc:deliver [TICKET-ID]`** -> Non-blocking continuous execution:
   - Claims subtask -> Builds in TDD slices (BE against frozen OpenAPI; FE with MSW mocks + WCAG 2.2 AA; DB with expand-and-contract DDL + rollback).
   - Any explicit extra requirement you type during `BUILDING` is auto-captured (redacted of secrets/PII) via `UserPromptSubmit` as `scopeDeltaHours` without altering the immutable Gate 1 baseline.
   - Runs tests, hybrid Snyk, WCAG a11y via `det-digest.mjs` (up to 3 autonomous fix loops), optional custom `BACKEND_TESTING`, late integration (`INTEGRATING`), and risk-tiered AI review (`det-impact.mjs` -> 0 subagents for Low, 2 for Medium, full matching panel for High) -> Opens GitHub PRs -> Pauses at **Checkpoint 2**.
   - Review PRs & Decision Card in **Dev Helper Workbench** -> Click **Approve Ship** (or grant audited waiver).
3. **`/ai-sdlc:ship`** -> Merges PRs strictly in DAG order (**DB -> BE -> FE -> QA**), closes tickets with efficiency & model cost summary, seals SHA-256 `metrics.json`, triggers detached Hub sync, and surfaces `/retro` improvement proposals.

### 5.3 Agile Mode (Without Jira) vs. Clash-Free Jira Sync
- **Without Jira:** Manage sprints directly via `/ai-sdlc:sprint` (`start-sprint`, `add-ticket`, `claim`, `complete`, `close-sprint --carryover-to sprint-02`) backed by GitHub Issues or `.ai-sdlc/agile/*.json`.
- **With Jira (or Added Mid-Project):** Field-level Single Source of Truth prevents clashes — Jira owns business fields (`title`, `ac`, `sprint`, `priority`), while the Hub owns governance/efficiency fields (`lockedBaseHours`, `aiCostUsd`, `snykStatus`, `wcagStatus`, `auditHeadHash`), synced strictly via `ticket-map.json` + structured comments/labels.

---

## Layer 6: Autonomy Graduation (55/45 -> 80/20) & Tool Improvement Loop

Control autonomy progression per project in **Audit Hub Config Studio** (`autonomyLevel`):
1. **`L1-guided` (Weeks 1–4, ~55% AI / 45% Human):** Validate PERT baselines (<20% variance) and verify deterministic test/a11y/Snyk scripts across pilot repos.
2. **`L2-autopilot` (Months 2–3, ~70% AI / 30% Human):** Enable uninterrupted `/deliver` loop; humans focus strictly on Checkpoint 1 & Checkpoint 2. Target >85% first-pass CI green rate.
3. **`L3-risk-tiered` (Month 4+, ~80% AI / 20% Human):** Low-risk tickets (`det-impact.mjs` = `low`, no auth/DDL/contract break) fast-track Checkpoint 1 and require only a 2-minute Decision Card sign-off at Checkpoint 2; High-risk tickets retain full dual-gate review.

**Weekly Tool Improvement Ritual (15 mins every Friday):**
1. Open Audit Hub **Tab 4 (Tool Improvement Analytics)** or run `/ai-sdlc:retro`.
2. Inspect top `remediationCauses` (e.g., recurring `wcag-a11y` or `unit-test` failures) -> add 1 concrete rule to `projects/<project>/CONSTRAINTS.md`.
3. Inspect `warnOverrideHeatmap` -> silence noisy rules or promote recurring manual fixes to auto-fix.
4. Check `avgCacheHitRatioPct` (target >= 65%), `avgSpecGapRatio`, and `modelMisallocations` (avoid Opus/Fable on low-risk XS/S tickets).

---

## Layer 7: Extending the Factory (Zero Core Code Changes)

### 7.1 Add a Specialized Backend Testing Phase (e.g., Contract / Load Testing)
1. Register or enable the phase in `config/pipeline-phases.json` (and `<org>/ai-sdlc-audit-hub/pipeline-phases.json`) — `BACKEND_TESTING` is already pre-registered at order `65`:
   ```json
   { "id": "BACKEND_LOAD_TEST", "order": 66, "label": "k6 / Gatling Load Test", "traceDepth": "minimal", "optional": true }
   ```
2. Drop a new skill folder `skills/be-load-test/SKILL.md` (with YAML frontmatter + standalone fallback + Anti-Rationalization table).
3. Inside the skill, transition cleanly using `audit-engine.mjs phase BACKEND_LOAD_TEST` and seal its compact summary via `audit-engine.mjs record-phase-trace BACKEND_LOAD_TEST --data '{"status":"PASS","p95Ms":118,"rps":500}'`. Costs, timelines, and Hub dashboards render the new phase automatically.

### 7.2 Add a Specialized Review Persona (e.g., Distributed Systems or FinOps Auditor)
1. Create `core/personas/distributed-systems-auditor.json` with `id`, `description`, `tools`, and `instructions`.
2. Run `node scripts/build-adapters.mjs` -> automatically generates Claude `.md`, Codex `.toml`, and Copilot `.agent.md` agent files.
3. Run `node scripts/eval-plugin.mjs` and tag a new release (e.g., `v3.3.0`).

### 7.3 Add a New Tech Stack or Role Pack
- **New Stack (e.g., Python FastAPI, Go, Flutter):** Create `stacks/<id>/stack.json` (`domain`, `detectFiles`, OS-aware `posix`/`win32` `commands`, `estimationWeights`, `policies[]`) + `stacks/<id>/standards.md`.
- **New Role Pack (e.g., SRE, Security Champion, UX Designer):** Create `roles/<id>/role.json` + `roles/<id>/guide.md` and enable it in `project-config.json` -> `rolesEnabled[]`.

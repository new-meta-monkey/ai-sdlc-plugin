# AI-SDLC Plugin — Software Factory v3.3

Control plane and developer runtime for the **Enterprise AI-SDLC Software Factory v3.3**. One cross-agent plugin for **Claude Code**, **OpenAI Codex CLI** and **GitHub Copilot**, using only GitHub, GitHub MCP and Jira MCP.

## What it is

- A governed autopilot for software delivery: plan, build, test, review, ship, with a human at the two checkpoints.
- Natural language first. Say what you want in plain words; the router infers the mode and shows a 3-line confirmation card before starting.
- Local hooks stay non-blocking for policy items so developer flow is never stalled. The same rules are hard-enforced on GitHub by the PR gates in this repo.

## The 3-verb autopilot

- **`/ai-sdlc:start`** — Brainstorm, then Markdown discovery and intake (PRD, flows, contracts, subtasks with PERT estimates), then a final plan. Pauses at **Checkpoint 1** for human approval in the Dev Helper Workbench.
- **`/ai-sdlc:deliver [TICKET-ID]`** — Claims a subtask and builds in TDD slices (backend against frozen OpenAPI, frontend with MSW mocks and WCAG 2.2 AA, database with expand-and-contract DDL and rollback). Runs tests, Snyk and WCAG checks with up to 3 autonomous fix loops, runs risk-tiered review, opens PRs. Pauses at **Checkpoint 2** for human approval.
- **`/ai-sdlc:ship`** — Merges PRs strictly in DAG order (DB, then backend, then frontend, then QA), closes tickets with lead time and model cost, seals the SHA-256 metrics ledger, triggers the Audit Hub sync, and outputs retro tips.

## What's inside

- **10 skills** — 3 autopilot verbs (`start`, `deliver`, `ship`) and 7 standalone utilities (`router`, `setup`, `sprint`, `test`, `review`, `retro`, `sync`).
- **5 review personas** — code reviewer, DB migration auditor, QA test auditor, security and accessibility auditor, web performance auditor.
- **9 native hooks** — SessionStart, DirectoryAdded, UserPromptSubmit, PreToolUse, PostToolBatch, SubagentStart, SubagentStop, PreCompact, Stop, StopFailure and SessionEnd.
- **4-layer policies** — common policies (estimation, Snyk security, cloud decisions, AI value filter, anti-rationalization) and domain policies for frontend, backend, database and QA.
- **Deterministic zero-token scripts** — workspace registration, agent launcher, preflight doctor, blast-radius impact analysis, log digest, audit engine, cost tracker, gate guard, redaction, agile engine, sync daemon and workbench server.
- **Dev Helper Workbench** — local interactive UI (http://127.0.0.1:8080) for reviewing Markdown docs and approving checkpoints with one click.
- **Stacks and roles** — Spring Boot, .NET, Angular, React, SQL DB, QA Playwright; engineering, PO, BA, DB and QA role packs.
- **Curated upstream skills** — `config/upstream-skills.json` composes vetted third-party playbooks (Matt Pocock engineering skills, Addy Osmani agent skills, official Angular skills, ng-agentic-skills) into `.ai-sdlc/vendor-skills/` via `scripts/sync-upstream-skills.mjs`, matched to stack and phase. Competing meta-routers are excluded; AI-SDLC keeps governance, audit and routing. Setup syncs them automatically; `node scripts/sync-upstream-skills.mjs --list` shows the registry.
- **Server-side PR governance** — reusable workflow (`.github/workflows/reusable-pr-governance.yml`) and the `install-pr-gate.mjs` installer for product repos. See the setup section below.

## Two-repo layout

| Repo | Role |
| --- | --- |
| **ai-sdlc-plugin** (this repo) | Control plane and dev runtime |
| [ai-sdlc-audit-hub](https://github.com/new-meta-monkey/ai-sdlc-audit-hub) | Telemetry and config hub: 30-minute consolidation, SHA-256 chain verification, 7-tab executive dashboard, Config Studio |

Product repos stay clean. Governance cannot be bypassed. Team telemetry never suffers Git merge conflicts.

## Setup

### Plugin repo (one time, about 10 minutes)

1. Clone this repo.
2. Validate it:
   ```bash
   node scripts/eval-plugin.mjs
   claude plugin validate .
   ```
3. Tag the release:
   ```bash
   git tag v3.3.3 && git push origin v3.3.3
   ```

### Developer machine (about 5 minutes per project)

1. Needs Node.js 20 or newer, Git, and GitHub MCP (plus Jira MCP if you use Jira).
2. Register separate local repos into a virtual multi-repo workspace:
   ```bash
   node scripts/det-workspace.mjs init --name orders-platform ~/repos/orders-db ~/repos/orders-api ~/repos/orders-web
   node scripts/det-doctor.mjs --force
   node scripts/sync-daemon.mjs --mode pull --workspace .
   ```
3. Launch the cross-repo agent and the workbench:
   ```bash
   node scripts/launch-agent.mjs
   node scripts/serve-workbench.mjs --port 8080 --workspace .
   ```

### Solo mode — dashboard with no hub repo

One developer, no team hub, no separate repo: the same 7-tab dashboard runs locally off your own `.ai-sdlc/runs` audit data.

```bash
node scripts/serve-workbench.mjs --port 8080 --workspace .
# Open http://127.0.0.1:8080/dashboard/
```

It shows Executive Overview, Cost & ROI, Delivery Start to End, Tool Improvement Analytics, Agile Sprints & WIP, Standalone Skills, and Config Studio — the same experience as the team dashboard, with a **Solo Mode · Local Data** badge instead of team data. The summary is generated from local runs on server start and on every Re-Aggregate click, and stored under `.ai-sdlc/dashboard/` in your workspace (never in the plugin dir). Config Studio edits save back to your local `.ai-sdlc/project-config.json`. Solo mode is automatic whenever no Audit Hub repo is configured (`auditHub.repo` missing in `project-config.json`); set one later and the same dashboard shows team data instead. See `docs/multi-team-setup.md` for the team setup.

### PR gates on product repos (about 3 minutes per repo)

1. Add the org-level Actions secret `SNYK_TOKEN` under Org Settings, Secrets and variables, Actions. This secret is optional: without it, the Snyk job is waived as **NOT TESTED** (a warning in the PR checks, non-blocking). With it, Snyk runs and **only Critical findings block the PR**; High, Medium and Low warn without blocking.
2. Run the installer from this repo for each product repo:
   ```bash
   node scripts/install-pr-gate.mjs --stack spring-boot --org new-meta-monkey --target ../orders-api
   ```
   No clone needed either: the installer fetches its own templates from GitHub when run standalone (via `gh api` if you are logged in, else HTTPS with `GH_TOKEN`). Download just the one file and run it:
   ```bash
   gh api repos/new-meta-monkey/ai-sdlc-plugin/contents/scripts/install-pr-gate.mjs?ref=main --jq .content | base64 -d > install-pr-gate.mjs
   node install-pr-gate.mjs --stack spring-boot --org new-meta-monkey --target ../orders-api
   ```
3. Import the org ruleset template (`github-ruleset-template/org-main-protection-ruleset.json` in this repo) under Org Settings, Repository, Rulesets. Every repo enforces one required check: **enforce / AI-SDLC Governance Verdict**. The installer also copies a `CODEOWNERS` file into each product repo; the 6 ready-made caller workflows live in `product-repo-callers/` (one per stack).

Multiple teams, separate audit logs: see [Multi-Team Setup](docs/multi-team-setup.md) — one plugin, one Audit Hub repo per team, linked by a single config field.

## Governance rules

- **Hard blocks (local and GitHub):** hardcoded secrets, `git push --force main`, autonomous edits to settings, hooks, org config or CI files, unflagged destructive DDL (`DROP TABLE`, `TRUNCATE`).
- **Soft warnings (non-blocking locally, hard-enforced on GitHub PR):** pre-gate edits, large file reads (over 400 lines), WCAG Serious/Critical findings during local dev.
- **Snyk (GitHub PR):** only **Critical** findings block the merge. High, Medium and Low findings warn without blocking. If `SNYK_TOKEN` is not configured, or a scan cannot produce a report, the Snyk gate is waived as **NOT TESTED** (warning, non-blocking). `fast-track-poc` profile or an audited `[WAIVE-SNYK: reason]` PR tag makes all findings advisory.

## Autonomy graduation

Per project, in the Audit Hub Config Studio: **L1-guided** (weeks 1 to 4, about 55/45 AI/human), **L2-autopilot** (months 2 to 3, about 70/30), **L3-risk-tiered** (month 4 onward, about 80/20). Low-risk tickets fast-track Checkpoint 1; high-risk tickets keep full dual-gate review.

## Extending without touching core scripts

- **New skill:** drop `skills/<name>/SKILL.md` with frontmatter, standalone fallback and an anti-rationalization table.
- **New persona:** drop `core/personas/<id>.json` and run `node scripts/build-adapters.mjs` to recompile Claude, Codex and Copilot agents.
- **New stack or role:** drop `stacks/<id>/{stack.json, standards.md}` or `roles/<id>/{role.json, guide.md}` and validate with `node scripts/eval-plugin.mjs`.

## Docs

- [Master Setup and Orchestration Guide](docs/AI-SDLC_v3.2_Master_Setup___Orchestration_Guide.md)
- [Layer-by-Layer Setup and Usage Guide](docs/AI-SDLC-v3.2-Setup-and-Usage-Guide.md)
- [v3.3 Changes & Curated Upstream Skills Adoption Guide](docs/AI-SDLC_v3.3_Changes___Curated_Skills_Adoption_Guide.md)

## Version

**v3.3.3** — **Gate repair: the PR governance gate had never actually run on GitHub.** The reusable workflow tested `secrets.SNYK_TOKEN` inside step `if:` conditions; GitHub forbids the secrets context there and rejects the whole workflow file before any job runs ("Unrecognized named-value: 'secrets'"). Local YAML parsing and local Snyk tests could not catch this platform rule, so **product repos pinned at v3.3.2 or earlier have gates that never ran on GitHub — treat those releases as ungated and re-pin to v3.3.3**. Fix: token presence is computed once into a job-level env boolean (`SNYK_TOKEN_PRESENT`) and steps test the env value; behaviour is unchanged (token configured runs the scan, missing token waives as NOT TESTED, only Critical blocks). The strict eval now flags `secrets.` inside workflow `if:` conditions, proven with a negative test, and a new gate self-test workflow runs this repo's own gate on every pull request to main. Caller templates and the installer now pin `@v3.3.3`.

**v3.3.2** — Added the [v3.3 Changes & Curated Upstream Skills Adoption Guide](docs/AI-SDLC_v3.3_Changes___Curated_Skills_Adoption_Guide.md) to the repo docs: root-cause write-up of the v3.2 skill-loading failures, the curated-composition architecture, the full phase/stack mapping of adopted upstream skills, and sync/customize instructions.

**v3.3.1** — Removed the `be-test-strategist` persona and `be-contract-load-test` skill, with their PR-gate arm (the `require-be-contract-test` workflow input, the two optional backend contract test steps, the installer `--be-contract-test` flag, and the spring-boot/dotnet caller lines). The generic optional `BACKEND_TESTING` phase slot stays for teams that add their own backend testing skill.

**v3.3.0** — Curated upstream-skills composition (registry in `config/upstream-skills.json`, syncer `scripts/sync-upstream-skills.mjs`, stack `upstreamSkills[]` wiring, playbook references in start/deliver/router/setup); YAML-safe persona adapter generation (descriptions JSON-quoted by `build-adapters.mjs`); stricter self-eval (frontmatter slug/name-match/structural-char checks plus escape-corruption scans); skill descriptions rewritten in plain prose.

**v3.2.1** — YAML validity fixes (skill frontmatter quoted, workflow escape corruption repaired so the secret scan and PR gate parse and run correctly), Snyk gate now blocks only on Critical findings (missing token or failed scan = NOT TESTED waiver, non-blocking), hardened self-eval (real frontmatter validation + corruption scans), MIT LICENSE.

# AI-SDLC Software Factory v3.3 — Changelog & Curated Upstream Skills Adoption Guide

This document explains **(1) the root cause and exact fixes** applied in `ai-sdlc-factory-v3.3.zip` to resolve skill loading errors, and **(2) the architecture and workflow** for adopting curated upstream skills from `mattpocock/skills`, `addyosmani/agent-skills`, `angular/skills`, and `L-X-T/ng-agentic-skills` without creating router conflicts or context bloat.

---

## 1. Summary of Changes Made in `v3.3`

### A. Root Cause of Skill Errors in `v3.2`
In `v3.2`, **9 out of 10 `skills/*/SKILL.md` files** (`setup`, `start`, `deliver`, `ship`, `sprint`, `test`, `review`, `retro`, `sync`) failed strict YAML frontmatter parsing (such as `claude plugin validate .claude-plugin/plugin.json --strict` and Claude Code's runtime loader) because their `description:` values contained **unquoted colons (`: `)**.
* Example of the broken `v3.2` line:
  `description: Autopilot Verb 1: Interactive Brainstorm...`
* In strict YAML, an unquoted `: ` inside a scalar value is parsed as a nested mapping key, causing `YAML frontmatter failed to parse` and dropping the skill.

### B. Exact Fixes Applied in `v3.3`
| Area | Files Updated | Change Made |
| :--- | :--- | :--- |
| **Strict YAML Frontmatter** | All 10 `skills/*/SKILL.md`, 5 `agents/*.md`, 5 `adapters/copilot/.github/agents/*.agent.md` | Wrapped all `description:` values in double quotes (`description: "..."`) and verified 20/20 files pass strict YAML parsing. |
| **Strict CI Validator** | `scripts/eval-plugin.mjs` | Replaced basic regex matching with a strict frontmatter validator that fails CI on unquoted `: `, unquoted YAML structural characters (`[`, `{`, `*`, `&`, `!`, `>`, `@`, `|`), invalid name slugs, descriptions > 1024 chars, or folder-vs-name mismatches. The shipped validator additionally scans every text file for escape corruption (control bytes, orphan lines, tab indentation) and enforces Anthropic's skill rules (name ≤ 64 chars, no angle brackets in skill descriptions). |
| **Safe Adapter Compiler** | `scripts/build-adapters.mjs` | Updated persona compilation to emit `JSON.stringify(p.description)` across Claude `.md`, Codex `.toml`, and Copilot `.agent.md` so future personas never reintroduce unquoted YAML colons. |
| **Curated Upstream Registry** | `config/upstream-skills.json` *(new)* | Added a central, versioned registry mapping approved skills from all 4 upstream repositories to AI-SDLC phases, roles, and stacks. |
| **Zero-Dep Upstream Syncer** | `scripts/sync-upstream-skills.mjs` *(new)* | Added a cross-platform sync script that clones/updates upstream repos into a local cache, copies only curated skills into `.ai-sdlc/vendor-skills/`, optionally copies them into Claude/Copilot/Codex skill folders, and **excludes competing meta-routers**. |
| **Stack & Skill Bindings** | `stacks/{angular,react,spring-boot,dotnet}/stack.json`, `stacks/angular/standards.md`, `skills/{router,setup,start,deliver,ship,test,review,retro}/SKILL.md` | Added `upstreamSkills[]` bindings to stack definitions and explicit upstream playbook references to AI-SDLC phase skills. |

---

## 2. How Curated Upstream Skills Are Adopted (Architecture)

Rather than copy-pasting 40+ third-party skills directly into the plugin (which causes version drift, context window bloat, and competing routers), `v3.3` uses **Curated Upstream Composition**:

1. **AI-SDLC Owns the Enterprise Governance Spine:**
   * Single Natural-Language Intent Router (`/ai-sdlc:router`)
   * SHA-256 hash-chained audit ledger (`audit.jsonl`) & Ticket Traceability (`ACs`, `Gaps`, `Impacted Files`, `Subtasks`, `Mid-Build Prompt Additions`)
   * PERT Base Estimation Lock & Human Checkpoints 1 & 2
   * Model/Skill/Phase cost tracking, non-blocking 3-tier `gate-guard.mjs`, and GitHub Audit Hub sync.
2. **Upstream Catalogs Own Deep Domain & Engineering Execution Playbooks:**
   * Synced cleanly into `.ai-sdlc/vendor-skills/<skill-name>/` (and optionally linked into `.claude/skills/`, `.github/skills/`, or `.agents/skills/`).
   * **Competing Meta-Routers Are Automatically Excluded:** `config/upstream-skills.json` explicitly blocks `ask-matt` (from `mattpocock/skills`) and `using-agent-skills` (from `addyosmani/agent-skills`) so they never fight `/ai-sdlc:router` over user prompts.
   * **Progressive Disclosure:** Skills are loaded only when their mapped AI-SDLC phase or detected stack is active, preserving prompt-cache efficiency.

---

## 3. Phase & Stack Mapping of Adopted Upstream Skills

### A. Engineering Lifecycle Skills (`mattpocock/skills` + `addyosmani/agent-skills`)
| AI-SDLC Phase | AI-SDLC Skill | Adopted Upstream Skills | Role / Purpose |
| :--- | :--- | :--- | :--- |
| **`BRAINSTORMING`** | `/ai-sdlc:start` | `interview-me`, `grill-with-docs` | 1-question-at-a-time interrogation; refines `GLOSSARY.md` & ADRs inline. |
| **`DISCOVERY`** | `/ai-sdlc:start` | `to-spec`, `spec-driven-development`, `improve-codebase-architecture`, `triage`, `context-engineering` | Structured PRD/SPEC synthesis, brownfield architectural deepening, issue triage, token hygiene. |
| **`PLANNING`** | `/ai-sdlc:start` | `to-tickets`, `planning-and-task-breakdown`, `wayfinder` | Tracer-bullet ticket DAG with explicit blocking edges and multi-session decision maps. |
| **`BUILDING`** | `/ai-sdlc:deliver` | `test-driven-development`, `incremental-implementation`, `implement`, `implement-spec`, `frontend-ui-engineering`, `observability-and-instrumentation` | Red-Green-Refactor TDD, thin vertical slices, accessible UI, structured logging/OTel. |
| **`TESTING`** | `/ai-sdlc:deliver`, `/ai-sdlc:test` | `debugging-and-error-recovery` | Evidence-driven root cause diagnosis during the 3-loop auto-fix cycle. |
| **`AI_REVIEW`** | `/ai-sdlc:deliver`, `/ai-sdlc:review` | `code-review-and-quality`, `security-and-hardening`, `performance-optimization` | 5-axis quality review, OWASP hardening, measure-first Core Web Vitals & backend profiling. |
| **`SHIPPING`** | `/ai-sdlc:ship` | `shipping-and-launch` | Feature flags, staged rollouts, and rollback checklists. |
| **`COMPLETED`** | `/ai-sdlc:retro` | `retro` | Post-session environment, `CONSTRAINTS.md`, and tooling improvements. |

### B. Angular Stack Skills (`angular/skills` + `L-X-T/ng-agentic-skills`)
Bound directly in `stacks/angular/stack.json` (`upstreamSkills[]`) and `stacks/angular/standards.md`:
| Upstream Source | Adopted Skill | AI-SDLC Phase | What It Enforces |
| :--- | :--- | :--- | :--- |
| **`angular/skills`** *(Official)* | `angular-new-app` | `DISCOVERY` | Official modern Angular CLI project scaffolding and structure. |
| **`angular/skills`** *(Official)* | `angular-developer` | `BUILDING` | Standalone components, `OnPush`, `signal`/`computed`/`linkedSignal`/`resource`/`httpResource`, `@if`/`@for` with `track`, typed forms, `inject()` DI, SSR, ARIA. |
| **`L-X-T/ng-agentic-skills`** | `ng-accessibility` | `TESTING` | WCAG 2.x AA & Angular CDK/ARIA checklists (`cdkTrapFocus`, `LiveAnnouncer`, `[attr.aria-*]`, `@angular-eslint/template/*`, `axe-core`). |
| **`L-X-T/ng-agentic-skills`** | `ng-performance` | `AI_REVIEW` | Measure → Identify → Fix → Verify Core Web Vitals, `NgOptimizedImage`, lazy `loadComponent`, `takeUntilDestroyed()` / `async` pipe. |

### C. Other Stacks (`react`, `spring-boot`, `dotnet`)
* **`stacks/react/stack.json`:** Bound to `frontend-ui-engineering`, `performance-optimization`, `test-driven-development`.
* **`stacks/spring-boot/stack.json` & `stacks/dotnet/stack.json`:** Bound to `security-and-hardening`, `observability-and-instrumentation`, `test-driven-development`.

---

## 4. How to Sync, Validate & Customize Upstream Skills

### 1. Validate Plugin Integrity
```bash
node scripts/eval-plugin.mjs
claude plugin validate .claude-plugin/plugin.json --strict
```

### 2. List All Registered Curated Skills
```bash
node scripts/sync-upstream-skills.mjs --list
```

### 3. Sync Into Your Developer Workspace
```bash
# Sync all 4 curated sources and link into Claude Code (.claude/skills/)
node scripts/sync-upstream-skills.mjs --all --workspace /path/to/workspace --link-to claude

# Or sync Angular-only skills for GitHub Copilot (.github/skills/) or Codex (.agents/skills/)
node scripts/sync-upstream-skills.mjs --sources angular-official,ng-agentic-skills --workspace . --link-to copilot
```

### 4. Corporate Firewall / Internal Mirror Support
If your organization blocks direct clones from public GitHub, mirror the 4 repositories into your internal GitHub Enterprise org and update the `"repo"` URLs in `config/upstream-skills.json`. Re-running `sync-upstream-skills.mjs` will pull from your internal mirrors automatically.

### 5. Adding More Upstream Skills Later
To adopt additional skills (e.g., another skill from `L-X-T/ng-agentic-skills` or a Spring Boot/React skill repo), add an entry to `config/upstream-skills.json` under `sources.<id>.skills[]` and re-run `node scripts/sync-upstream-skills.mjs`—zero core script changes required.
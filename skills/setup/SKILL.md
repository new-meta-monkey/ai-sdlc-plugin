---
name: setup
description: "Workspace and preflight onboarding that creates virtual multi-repo workspace.json and IDE code-workspace, runs det-doctor, syncs curated upstream skills, and configures Agile or One-Go mode."
---

# Workspace Onboarding & Preflight (`/ai-sdlc:setup`)
1. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/det-doctor.mjs" --force` to verify Node, Git, active stack CLIs, Snyk (or CI-hybrid fallback), GitHub/Jira MCP registration, and E2E SSO session state.
2. Register separate local repos into a virtual multi-repo workspace (zero manual IDE setup):
   `node "${CLAUDE_PLUGIN_ROOT}/scripts/det-workspace.mjs" init --name "<project>" <repo-path-1> <repo-path-2> ...`
3. Configure `.ai-sdlc/project-config.json` (One-Go vs Agile sprints, ticket provider `jira|github-issues|local`, Audit Hub repo, `autonomyLevel` L1/L2/L3) and workspace `CLAUDE.md`, `CONSTRAINTS.md`, `GLOSSARY.md`.
4. Sync curated upstream skills matching detected stacks (excludes competing meta-routers):
   `node "${CLAUDE_PLUGIN_ROOT}/scripts/sync-upstream-skills.mjs" --sources angular-official,ng-agentic-skills,addyosmani-agent-skills,mattpocock-engineering --workspace . --link-to claude`
5. Inform the dev they can open the **Dev Helper Workbench** via `node "${CLAUDE_PLUGIN_ROOT}/scripts/serve-workbench.mjs" --port 8080`.

## Anti-Rationalization Rules
| Excuse | Rebuttal |
| :--- | :--- |
| "Paste raw build/Snyk logs to save a script call." | Always use `det-digest.mjs`; raw logs waste thousands of tokens and degrade reasoning. |
| "Skip brainstorming and guess ambiguous specs." | Ask 1-2 crisp questions upfront; guessing creates costly mid-build rework loops. |
| "Try to code around AUTH_SESSION_EXPIRED." | Expired staging SSO is never an app bug; pause cleanly and prompt `auth-capture.mjs`. |

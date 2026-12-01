# Core Anti-Rationalization Guardrails
| Excuse | Rebuttal |
| :--- | :--- |
| "Too small for tests or verification." | Every behavior change gets proof; tiny unverified edits cause production regressions. |
| "Snyk CLI missing locally, mark 0 issues." | Never fabricate 0; inspect GitHub PR alerts via GitHub MCP and audit statically. |
| "Skip rollback script for additive DDL." | Every forward migration requires a verified rollback script before PR merge. |
| "Force an AI feature into the PRD." | Apply `ai-value-filter.md`; reject AI-washing when deterministic code is superior. |

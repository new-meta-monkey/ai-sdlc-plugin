---
name: be-contract-load-test
description: "Specialized Backend Contract Parity (OpenAPI/Pact) and Load/Resilience Testing (k6/Gatling) phase extension (`BACKEND_TESTING`) for Spring Boot and .NET services."
---

# Backend Contract & Load Testing (`/ai-sdlc:be-contract-load-test`)

- **Standalone Mode:** Works immediately on any Spring Boot or .NET repo against a frozen OpenAPI spec (`contracts/*.yaml`) or local running service (`http://localhost:8080` / `5000`), logging `audit-engine.mjs adhoc --skill be-contract-load-test`.
- **Governed Mode:** Runs automatically during the `BACKEND_TESTING` phase inside `/ai-sdlc:deliver` when OpenAPI contracts or high-traffic endpoints are modified.

## Execution Steps
1. **Transition Phase (Governed Mode):**
   `node "${CLAUDE_PLUGIN_ROOT}/scripts/audit-engine.mjs" phase BACKEND_TESTING`
2. **Contract Parity Verification (Spring Boot & .NET):**
   - Compare live/generated OpenAPI spec (`/v3/api-docs` or `swagger.json`) against frozen `contracts/<service>-openapi.yaml`.
   - Verify HTTP status codes, required fields, RFC 7807 `ProblemDetail` error shapes, and BOLA/BFLA `401`/`403` enforcement.
   - Run Pact consumer/provider tests or Schemathesis/Dredd contract checks if configured in the repo.
3. **Smoke Load & Latency Gate:**
   - If `k6` is available (or via Docker `grafana/k6`), run a lightweight 30-second smoke load test (20 VUs) against critical modified endpoints, verifying `http_req_duration p(95) <= 250ms` and `http_req_failed < 0.1%`.
   - If `k6` is absent, run concurrent integration test assertions verifying connection pool stability and downstream timeout handling.
4. **Digest & Record Compact Phase Trace:**
   - Parse raw output via `node "${CLAUDE_PLUGIN_ROOT}/scripts/det-digest.mjs" --kind test --file <log>` (never paste raw load logs into context).
   - Seal phase summary:
     `node "${CLAUDE_PLUGIN_ROOT}/scripts/audit-engine.mjs" record-phase-trace BACKEND_TESTING --data '{"status":"PASS","contractParity":"100%","p95Ms":118,"errorRatePct":0}'`

## Anti-Rationalization Rules
| Excuse | Rebuttal |
| :--- | :--- |
| "Skip contract parity because unit tests passed." | Unit tests mock boundaries; contract parity catches breaking DTO/field drift before FE integration fails. |
| "Paste full k6 stdout into the chat." | Always pipe through `det-digest.mjs` and record only the compact JSON metrics summary. |

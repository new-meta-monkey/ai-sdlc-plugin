# Backend Domain Standards (Spring Boot, .NET & Future BE)
- **OWASP API Top 10:** Service-layer BOLA/BFLA authorization, strict DTO separation from persistence entities, parameterized queries only, RFC 7807 `ProblemDetail` errors without stack leakage.
- **Contracts & Resilience:** OpenAPI 3.1 contract parity, explicit connect/read timeouts, bounded retries with jitter, PII-redacted structured JSON logs.

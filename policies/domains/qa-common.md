# QA Domain Standards (Playwright + axe-core + Contract Integration)
- Map every AC to an automated unit, integration, or Playwright E2E test; run `@axe-core/playwright` WCAG 2.2 AA checks on critical flows.
- Respect `AUTH_SESSION_EXPIRED`: never "fix" app code when staging SSO expires — trigger `auth-capture.mjs` refresh.

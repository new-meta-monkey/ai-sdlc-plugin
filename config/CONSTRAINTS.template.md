# Repository Engineering Constraints (`CONSTRAINTS.md`)

- **Unit Test Coverage:** >= 80% on modified files (relaxed in `fast-track-poc` profile)
- **Snyk SCA & SAST:** 0 Critical, 0 High before PR merge
- **Web Accessibility (FE):** WCAG 2.2 AA — 0 Critical, 0 Serious (`axe-core` + ESLint a11y)
- **Database Migrations (DB/BE):** Expand-and-contract DDL + verified rollback script
- **Performance:** FE bundle delta <= 25 KB gzipped; BE P95 <= 250ms with explicit outbound timeouts

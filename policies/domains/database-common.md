# Database Domain Standards (PostgreSQL/Flyway & SQL Server/EF Core)
- **Zero-Downtime Expand-and-Contract:** Add nullable/default first, backfill, switch readers, drop legacy in Phase 2 (`EXPAND-CONTRACT-PHASE-2`).
- **Safety:** Mandatory rollback/down script, indexed foreign keys, non-blocking index creation (`CONCURRENTLY` / online DDL).

# Multi-Team Setup: One Plugin, Separate Audit Hub Per Team

One plugin ships for everyone. Each team keeps its own audit log in its own Audit Hub repo. Nothing in the plugin is tied to one hub: the link between a workspace and a hub is one config field, not code.

## How the audit log travels

- **Dev machine:** every run writes `.ai-sdlc/runs/<run>/audit.jsonl`. Each entry is SHA-256 chained to the previous one (each entry carries `prevHash` and its own `hash`), starting from `GENESIS`. The chain makes tampering visible: change one entry and every hash after it breaks.
- **Sync up:** the sync daemon (`scripts/sync-daemon.mjs`, fired by the Stop and SessionEnd hooks, 15-minute debounce) pushes the run files to the hub repo on branch `sync/<project>/<dev>`, under `telemetry/org/<org>/project/<project>/dev/<dev>/`. It copies `state.json`, `audit.jsonl`, `metrics.json` and `efficiency-report.md` for each run.
- **Hub consolidation:** the hub workflow `consolidate-sync.yml` runs every 30 minutes. It imports only each dev's own partition (a dev's branch can only ever touch their own `dev/<dev>/` folder), runs `node scripts/verify-hub.mjs --strict true` to verify every SHA-256 chain, aggregates the results into `dashboard/data/summary.json` plus quarterly shards in `dashboard/data/quarters/`, and publishes the 7-tab dashboard.

## The bridge works both ways

- **Telemetry up:** audit logs, run state and metrics go from the plugin to the hub.
- **Config down:** the hub pushes config back into the dev workspace whenever the hub version is newer. The sync daemon pulls `org-config.json`, `model-pricing.json`, `project-config.json`, `CONSTRAINTS.md` and `GLOSSARY.md` from the hub's `main` branch into `.ai-sdlc/`. So the hub is the source of truth for the rules, and the plugin is the source of truth for the log.

## Registration is one field, not code

The plugin never hardcodes a hub. The workspace file `.ai-sdlc/project-config.json` decides which hub this project reports to:

```json
"auditHub": {
  "repo": "new-meta-monkey/ai-sdlc-audit-hub",
  "branch": "main",
  "telemetryRoot": "telemetry",
  "syncDebounceMinutes": 15,
  "syncAdhocRuns": true
}
```

Change `auditHub.repo` and the same installed plugin reports to a different hub. That is the whole registration.

## Per-team recipe

1. **Fork the hub, not the plugin.** Copy the `ai-sdlc-audit-hub` repo into the team's org, for example `team-a/ai-sdlc-audit-hub`. The plugin stays exactly as shipped.
2. **In their hub:** set the team's org in `org-config.json`, and add their project under `projects/<their-project>/project-config.json` (copy the example in the plugin repo under `config/project-config.example.json`, then set org, project, repos and governance profile).
3. **In their hub settings:** enable Actions write permissions (Settings, Actions, General, Workflow permissions, Read and write), and run the consolidation workflow once by hand to prime `dashboard/data/summary.json`.
4. **In each dev workspace:** set `auditHub.repo` to the team's hub in `.ai-sdlc/project-config.json`. This is step 3 of the `/ai-sdlc:setup` skill; nothing else needs configuring.
5. **Install the same plugin** from the marketplace (`/plugin marketplace add new-meta-monkey/ai-sdlc-plugin`, then `/plugin install ai-sdlc@enterprise-ai-sdlc-factory`). No fork, no rebuild, no separate release.

After that, the team's devs sync to `sync/<project>/<dev>` on their own hub, their dashboard shows only their data, and their locked gates and rates come down from their own `org-config.json`.

## How teams stay separated

- **Partitions are namespaced** by org, project and dev: `telemetry/org/<org>/project/<project>/dev/<dev>/`. The consolidation workflow only imports the partition that matches the branch name, so one team's data can never land in another team's folder.
- **Dev identity is hashed** in the metrics (`developerHash` is the first 10 characters of the SHA-256 of the dev handle). The org config also has `anonymizeDevInExecutiveView` to hide dev names in the executive view while still allowing tech-lead drilldown.

## See also

- [Main README](../README.md)
- [Master Setup and Orchestration Guide](AI-SDLC_v3.2_Master_Setup___Orchestration_Guide.md)

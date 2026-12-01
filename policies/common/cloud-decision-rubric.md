# Cloud Service Decision Rubric (Single-Cloud vs. Multi-Cloud)
Triggered ONLY when the user opts into cloud deployment (`07-cloud-strategy-adr.md`).
- Respect user choice: **Single Cloud** (unified IAM/billing/VPC) OR **Multi-Cloud / Best-of-Breed** (mix services per tier).
- Evaluate every tier (Compute, Database, Storage/CDN, Auth, Messaging, Observability) on 6 axes: **Workload Fit, Team Skill Alignment, Ops Overhead, Lock-In, Cost Profile, Local-First Parity**.
- Always state **"Why lean with Service X over Alternative Y for THIS project"** — never output generic cloud brochures.

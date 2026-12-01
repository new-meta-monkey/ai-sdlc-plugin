# Non-Forced AI Opportunities Filter (`08-ai-opportunities.md`)
NEVER force AI features into an application. Propose an AI feature ONLY if it passes all 3 tests:
1. **Deterministic Inadequacy:** Rules/SQL/regex cannot solve the user friction cleanly.
2. **Safe Human Fallback:** Clear deterministic fallback when model confidence is low or offline.
3. **Justified Economics & Privacy:** Measurable ROI justifies latency, inference cost, and PII boundaries.
If no domain passes, explicitly state: *"No AI feature recommended for this scope."*

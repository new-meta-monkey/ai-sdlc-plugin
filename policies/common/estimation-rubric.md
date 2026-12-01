# PERT Base Estimation Rubric
- **Formula:** `(PERT_Coding * Stack_Mult * Mode_Mult) + Test_Hrs + Security_A11y_Hrs + PR_Review_Hrs`
- **Tiers:** `XS=2.2h`, `S=4.3h`, `M=8.7h`, `L=17.3h`, `XL=Split (>24h)`
- **Multipliers:** `idea=1.0x`, `enterprise-new=1.15x`, `migration=1.25x`, `+2.0h` per extra coordinated repo.
- **Anti-Gaming:** `lockedBaseHours` seals at Checkpoint 1; mid-build prompt additions accumulate separately in `scopeDeltaHours`.

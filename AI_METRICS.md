# 📈 AI Native Performance Dashboard

## Feature Breakdown

> Token costs estimated from per-phase output-token deltas in session log.
> `track-metrics.js` appends session rows to the **Session Log** table below.

| Feature Name | Token Cost ($) | Loops to Success | Rework Count | Human Interventions |
| :--- | :--- | :--- | :--- | :--- |
| Project Scaffolding (Angular + NestJS) | $2.00 | 1 | 0 | 0 |
| Root Workspace + CLAUDE.md | $0.25 | 1 | 1 | 0 |
| /task Skill | $0.20 | 1 | 0 | 1 |
| /grill-me + Requirements Intake | $2.40 | 1 | 0 | 0 |
| Firebase Auth — Backend | $14.80 | 2 | 2 | 1 |
| Firebase Auth — Frontend | $11.80 | 1 | 1 | 0 |
| Docker + Prisma DB Setup | $1.80 | 3 | 0 | 4 |
| npm 11 Workspace Routing Fix | $0.80 | 3 | 0 | 0 |
| CLAUDE.md /init + AI_METRICS.md | $2.54 | 1 | 0 | 0 |
| **Session Total** | **$36.59** | — | **6** | **6** |

### Column Definitions

| Column | Meaning |
| :--- | :--- |
| **Token Cost ($)** | Estimated from output-token phase delta × session cost ratio |
| **Loops to Success** | Agent iterations before build + tests passed |
| **Rework Count** | Code revisions after initial implementation (spec or quality review failures) |
| **Human Interventions** | Times user had to manually act (install tools, set credentials, run shell cmd) |

---

## Session Log

> Auto-appended by `SessionEnd` hook via `.claude/scripts/track-metrics.js`.
> `Input Tokens` = new + cache_write + cache_read combined.
> Cache-aware pricing: input $3/M · cache_write $3.75/M · cache_read $0.30/M · output $15/M.

| Date | Strategy | Input Tokens | Output Tokens | Est. Cost ($) |
| :--- | :--- | :--- | :--- | :--- |
| 2026-06-03 | Caveman 🥷 | 101595718 | 386801 | $66.4837 |
| 2026-06-02 | Caveman 🥷 | 66736368 | 301780 | $41.3819 |
| 2026-06-02 | Caveman 🥷 | 64552845 | 298962 | $37.8120 |

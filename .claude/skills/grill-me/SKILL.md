---
name: grill-me
description: Interview the user relentlessly about a plan or design in ACTIVE_TASK.md until reaching shared understanding, resolving each branch of the decision tree. Use when user wants to stress-test a plan, get grilled on their design, or mentions "grill me".
---

Interview me relentlessly about every aspect of the plan outlined in `ACTIVE_TASK.md` (or the current feature discussion) until we reach a shared understanding of how it will be implemented across our Angular, NestJS, PostgreSQL, and Firebase Auth stack. 

Walk down each branch of the design tree, resolving dependencies between decisions one-by-one. 

Rules for grilling:
1. **Provide Recommendations:** For each question you ask, you MUST provide your recommended answer or architectural approach based on our tech stack.
2. **One at a Time:** Ask the questions strictly ONE AT A TIME. Do not give me a list of 5 questions to answer at once. Wait for my response before moving to the next branch of the decision tree.
3. **Explore First:** If a question you have can be answered by exploring the existing codebase (e.g., checking existing NestJS DTOs, Angular standalone configurations, or Postgres schemas), explore the codebase instead of asking me.
4. **Update State:** Once we have resolved a decision branch, silently update the `ACTIVE_TASK.md` to reflect the agreed-upon architecture before asking the next question.
5. **Global Vision Sync:** Once all decisions are resolved, you MUST extract the final architectural decisions, generate a brief summary, and append it to the `## 2. Architectural Decisions (ADRs)` section of `ARCHITECTURE.md`.
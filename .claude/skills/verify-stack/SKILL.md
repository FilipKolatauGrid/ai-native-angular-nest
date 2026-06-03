---
name: verify-stack
description: Full-stack verification harness. Runs NestJS compilation, Angular compilation, and Postgres schema checks sequentially. Parses failures into structured error reports for agent consumption.
disable-model-invocation: true
---

# /verify-stack — Full Stack Verification

## Trigger

User runs `/verify-stack`. Do not invoke this skill automatically.

## Behavior

Run the three steps below **sequentially**. Stop at the first failure, output the structured error report, and do not proceed to subsequent steps.

---

## Step 1 — Backend: NestJS Compilation

```bash
npm run build -w backend
```

**On success:** print `✓ Backend (NestJS): OK` and proceed to Step 2.

**On failure:** collect all output from stderr/stdout and format as:

```
✗ Backend (NestJS): FAILED

ERRORS:
```

For each error line that matches TypeScript/NestJS compiler output, extract and format:

```
  [<file>:<line>:<col>]  <TS-code>  <message>
```

Example input:
```
backend/src/auth/firebase-auth.guard.ts:15:5 - error TS2345: Argument of type 'string' is not assignable to parameter of type 'number'.
```

Example output:
```
  [backend/src/auth/firebase-auth.guard.ts:15:5]  TS2345  Argument of type 'string' is not assignable to parameter of type 'number'
```

If the error has no file reference (e.g. module resolution errors), print as-is prefixed with `  [build]  `.

After all errors: print total count, then:
```
ACTION REQUIRED: Fix the errors above before proceeding.
```

**Do not run Steps 2 or 3 if Step 1 fails.**

---

## Step 2 — Frontend: Angular Compilation

```bash
npm run build -w frontend
```

**On success:** print `✓ Frontend (Angular): OK` and proceed to Step 3.

**On failure:** collect output and format as:

```
✗ Frontend (Angular): FAILED

ERRORS:
```

Angular compiler errors come in two forms:

**TypeScript errors** (same format as backend):
```
  [<file>:<line>:<col>]  TS<code>  <message>
```

**Template errors** (Angular strict template checking):
```
  [<file>:<line>:<col>]  NG<code>  <message>
```

Example Angular template error input:
```
frontend/src/app/login/login.component.html:3:10 - error NG8002: Can't bind to 'ngModel' since it isn't a known property of 'input'.
```

Example output:
```
  [frontend/src/app/login/login.component.html:3:10]  NG8002  Can't bind to 'ngModel' since it isn't a known property of 'input'
```

Budget warnings (lines containing `WARNING`) are printed separately after errors as:
```
WARNINGS (non-blocking):
  <warning text>
```

After all errors: print total count, then:
```
ACTION REQUIRED: Fix the errors above before proceeding.
```

**Do not run Step 3 if Step 2 fails.**

---

## Step 3 — Database: Prisma Schema Check

Run both checks:

```bash
npx prisma validate
```

```bash
npx prisma migrate status
```

**On validate success + migrate status clean:** print `✓ Database (Prisma): OK`

**On validate failure:**

```
✗ Database (Prisma schema): FAILED

ERRORS:
  [backend/prisma/schema.prisma]  <error message from prisma validate>

ACTION REQUIRED: Fix schema errors above. Run `npx prisma generate` after fixing.
```

**On migrate status showing pending migrations:**

```
⚠ Database (Prisma migrations): DRIFT DETECTED

  The following migrations are pending (in schema but not applied to DB):
    - <migration name>

  Run: npx prisma migrate dev --name <name>
  Or:  npx prisma migrate deploy   (production)
```

**On DB connection failure** (prisma cannot reach Postgres):

```
✗ Database (Prisma): CONNECTION FAILED

  Could not connect to postgresql://localhost:5432/ai_native_harness
  Ensure Docker is running: docker compose up -d
```

---

## Final Summary

After all steps complete (or after first failure), print a summary table:

```
┌─────────────────────┬────────┐
│ Step                │ Status │
├─────────────────────┼────────┤
│ Backend  (NestJS)   │ ✓ OK   │
│ Frontend (Angular)  │ ✗ FAIL │
│ Database (Prisma)   │ —      │
└─────────────────────┴────────┘

Total errors: <n>   Warnings: <n>
```

Use `—` for steps that were skipped due to prior failure.

---

## Error Report Format (for agent consumption)

When errors exist, append this block after the summary so an agent can act on it directly:

```
--- AGENT INSTRUCTIONS ---
Fix the following errors in order. After fixing all errors in a step,
re-run that step's build command to verify before moving on.

<paste structured errors here grouped by step>
--- END AGENT INSTRUCTIONS ---
```

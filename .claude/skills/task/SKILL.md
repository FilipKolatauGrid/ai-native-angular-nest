---
name: task
description: Requirements intake skill for the SDLC. Parses a task description, runs Git initialization, and writes a structured ACTIVE_TASK.md. Handles full Git lifecycle including feature branch creation on start and commit/push/PR on completion.
---

# /task — Requirements Intake & Git Lifecycle

## Triggers

| Invocation | Behavior |
|------------|----------|
| `/task "<description>"` | Initialize task: git branch setup + write ACTIVE_TASK.md |
| `/task --done` | Complete task: generate commit message + git commit/push/PR |

---

## /task "<description>" — Initialization Flow

### Step 1: Generate branch slug

Derive a clean branch name from the description:
- Lowercase, hyphen-separated words only
- Strip articles, prepositions, and noise words
- Max 5 words after `feature/`
- Format: `feature/<slug>` (e.g., `feature/user-profile-sync`)

### Step 2: Run git initialization (headless)

Execute these Bash commands **in order**. Stop and report if any fails.

```bash
node .claude/scripts/git-init-task.js feature/<slug>
```

This script handles: stash check → checkout develop → fetch origin → pull origin develop → checkout -b feature/<slug>.

If the script exits non-zero, stop. Do not write ACTIVE_TASK.md. Report the git error to the user.

### Step 3: Write ACTIVE_TASK.md

Overwrite (or create) `ACTIVE_TASK.md` at the project root using the template below.

Populate every section from the description. No placeholder text. If a layer is genuinely unaffected, write `N/A — no changes required`.

```markdown
# ACTIVE_TASK

## Feature Title
<Concise title derived from the task description>

## Branch
feature/<slug>

## Status
Planning

---

## Architecture Blueprint

### Data Model Changes
<!-- List every new table, column, relation, or schema change.
     Format: entity name, field name, type, constraints, reason. -->
- [ ] <Entity>: add `<field>` (<type>, <constraint>) — <reason>

### NestJS Updates
<!-- List every new or modified module, controller, service, DTO, guard, pipe. -->
- [ ] Module: `<name>.module.ts` — <what it wires up>
- [ ] Controller: `<path>` — `<METHOD> /<route>` → <what it does>
- [ ] Service: `<name>.service.ts` — <business logic summary>
- [ ] DTO: `<name>.dto.ts` — <fields and validators>

### Angular Updates
<!-- List every new or modified component, route, service, model interface. -->
- [ ] Route: `/<path>` → `<ComponentName>` (lazy via `loadComponent`)
- [ ] Component: `<name>.component.ts` — <purpose>
- [ ] Service: `<name>.service.ts` — <what API calls it wraps>
- [ ] Interface: `<name>.model.ts` — <shape of the data>

---

## Task Checklist

### Database
- [ ] Write migration file for <change>
- [ ] Verify migration runs cleanly against local DB
- [ ] Update seed data if required

### Backend
- [ ] Scaffold feature module with `nest generate module <name>`
- [ ] Create DTO(s) with `class-validator` decorators
- [ ] Implement service logic (no business logic in controller)
- [ ] Implement controller with explicit return types
- [ ] Register module in `AppModule`
- [ ] Write unit tests for service (`<name>.service.spec.ts`)
- [ ] Write e2e test for route (`test/`)
- [ ] Run `npm run build -w backend` — must pass with zero errors
- [ ] Run `npm run test -w backend` — must pass

### Frontend
- [ ] Generate standalone component with `npm run ng -w frontend -- generate component <path>`
- [ ] Add lazy route to `app.routes.ts` using `loadComponent`
- [ ] Implement Angular service to call backend endpoint
- [ ] Define TypeScript interface matching backend response shape
- [ ] Build component template (SCSS only, no inline styles)
- [ ] Wire up reactive state (signals — default to signals, use RxJS only where streams are genuinely needed)
- [ ] Run `npm run build -w frontend` — must pass with zero errors and strict template checks
- [ ] Run `npm run test -w frontend` — must pass

### Verification Gate
- [ ] `npm run build` passes (both layers, zero errors)
- [ ] `npm test` passes (both suites)
- [ ] Feature manually tested in browser (dev server)
- [ ] Set Status → **Done** in this file
```

### Step 4: Confirm

Tell the user:
- Which branch was created
- How many checklist items per layer (Database / Backend / Frontend)
- Next step: `Update Status to In Progress and begin implementation`

---

## /task --done — Completion Flow

Run this flow **in order**. Stop at the first failure and report it.

### Step 1: Read context

Read `ACTIVE_TASK.md` to extract:
- `## Feature Title` — for PR title
- `## Branch` — to confirm current branch
- `## Status` — must be `Done`; if not, warn and ask user to confirm before continuing

### Step 2: Confirm Status is Done

If `Status` is not `Done`, print:
```
⚠  ACTIVE_TASK.md Status is not Done. Mark all Verification Gate items complete and set Status → Done before running /task --done.
```
Then stop.

### Step 3: Generate commit message

1. Run `git diff HEAD` and capture output.
2. Read `ACTIVE_TASK.md` (Architecture Blueprint + Checklist).
3. Synthesize a commit message:
   - Subject line: ≤72 chars, imperative mood, no trailing period. Start with a conventional commit type: `feat:`, `fix:`, `chore:`, `refactor:`, etc.
   - Body (optional): bullet list of the most significant technical changes. Specific: file names, function names, data model fields. No filler.
   - No mention of "Claude", "AI", "harness", or "automated".
4. Write the commit message to `.claude/tmp/commit-msg.txt`.

Example of good commit message:
```
feat: add user-profile endpoint with Firebase-synced Postgres upsert

- POST /api/user-profiles: new NestJS module, controller, service, DTO
- UserProfile Prisma model: id, firebaseUid, displayName, avatarUrl, bio
- ProfileService.upsert(): idempotent upsert keyed on firebaseUid
- Angular UserProfileService: PATCH /api/user-profiles wrapping HttpClient
- ProfileFormComponent: reactive form with HlmInputDirective, signal state
```

### Step 4: Run git-complete-task.js

```bash
node .claude/scripts/git-complete-task.js
```

This script:
1. Runs `verify-stack.js` (full build check) — aborts if non-zero
2. `git add .`
3. `git commit -F .claude/tmp/commit-msg.txt`
4. `git push origin <current-branch>`
5. `gh pr create --base develop` (or logs manual command if `gh` absent)

### Step 5: Confirm to user

Report:
- Commit SHA (`git rev-parse --short HEAD`)
- Branch pushed
- PR URL (if `gh` succeeded) or manual PR command

---

## Rules

- Status values: `Planning` → `In Progress` → `Verifying` → `Done`
- Update Status to `In Progress` when implementation begins.
- Update Status to `Verifying` when code is written but build/test hasn't passed yet.
- Update Status to `Done` only after the Verification Gate checklist is fully checked.
- Never mark tasks complete in the checklist until the corresponding command has actually been run and passed.
- All Angular work: standalone components only (`standalone: true`). Never introduce NgModules.
- All backend routes: kebab-case plural nouns (`/api/user-profiles`).
- TypeScript strict mode in both layers — no `any`, no loosened compiler flags.
- Never commit directly to `develop`, `main`, or `master`.

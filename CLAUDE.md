# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Session Initialization Rules

**At the start of every session, before any other action:**

1. Read `CODEBASE_MAP.md` — complete structural file layout of the project.
2. Read `ARCHITECTURE.md` — system design, data flow, and ADRs.

**Strictly forbidden:**
- Running recursive `find`, `ls -R`, or `glob` sweeps to discover project structure.
- Scanning `node_modules`, `dist`, `.git`, or `.angular` for any reason.

These two files contain everything needed to orient in the codebase. Use them. Only read individual source files when a specific implementation detail is required.

---

Before starting any new feature, read ARCHITECTURE.md to understand the global system design and constraints.

---

## Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Frontend | Angular (standalone, SCSS) | 21.x |
| Backend | NestJS | 11.x |
| ORM | Prisma | 7.x |
| Auth | Firebase Auth (client) + firebase-admin (server) | 12.x / 13.x |
| Database | PostgreSQL 16 (Docker) | — |
| Language | TypeScript | ~5.9 (frontend), ^5.7 (backend) |
| Frontend test runner | Vitest (via `@angular/build:unit-test`) | 4.x |
| Backend test runner | Jest + ts-jest | 29.x |

---

## Command Execution — Path Rules

**npm 11 workspace routing:** scripts with `:frontend` / `:backend` suffixes auto-route across all workspaces. Use explicit `-w <workspace>` from root. The root `package.json` only defines composite scripts (`build`, `test`, `start`).

```
CORRECT:   npm run build -w frontend        # explicit workspace target
CORRECT:   npm run build                    # composite — both workspaces
WRONG:     npm run build:frontend           # triggers npm 11 cross-workspace routing bug
WRONG:     cd frontend && npm run build     # loses root context
```

## Build & Test Commands

### Frontend

```bash
npm run start -w frontend          # ng serve → http://localhost:4200
npm run build -w frontend          # ng build → frontend/dist/frontend/
npm run watch -w frontend          # ng build --watch --configuration development
npm run test -w frontend           # ng test (vitest)
```

### Backend

```bash
npm run start:dev -w backend       # nest start --watch → http://localhost:3000
npm run build -w backend           # nest build → backend/dist/
npm run test -w backend            # jest (unit tests only)
npm run lint -w backend            # eslint --fix
npm run format -w backend          # prettier --write
cd backend && npm run test:cov     # jest --coverage
cd backend && npm run test:e2e     # jest --config ./test/jest-e2e.json
```

### Run single test file

```bash
# Backend
cd backend && node_modules/.bin/jest src/users/users.service.spec.ts

# Frontend — pass vitest pattern via ng test --include
npm run test -w frontend -- --reporter=verbose
```

### Both simultaneously

```bash
npm run start    # concurrently: ng serve + nest start --watch
npm run build    # sequential: frontend then backend
npm test         # sequential: frontend then backend
```

### Database (Prisma 7)

```bash
# Run from project root — prisma.config.ts at backend/ is found automatically
npx prisma migrate dev --name <migration_name>   # create + apply migration
npx prisma generate                              # regenerate client after schema change
npx prisma studio                                # browse DB in browser

# Local Postgres via Docker
docker compose up -d      # start postgres:16 on port 5432
docker compose down       # stop + remove containers
```

---

## Architecture

### Request flow (authenticated route)

```
Browser → Angular authInterceptor (attach Bearer token)
        → NestJS FirebaseAuthGuard (verify token via firebase-admin)
        → @CurrentUser() decorator (extract DecodedIdToken from request)
        → UsersController.getMe()
        → UsersService.findOrSync() (Prisma upsert on firebaseUid)
        → PostgreSQL users table
```

### Backend module structure

```
backend/src/
├── app.module.ts              ← imports ConfigModule, PrismaModule, AuthModule, UsersModule
├── prisma/
│   ├── prisma.service.ts      ← @Global() PrismaClient wrapper (PrismaPg adapter)
│   └── prisma.module.ts       ← global module, exports PrismaService
├── auth/
│   ├── firebase-admin.service.ts  ← verifyIdToken(); throws at startup if env var missing
│   ├── firebase-auth.guard.ts     ← CanActivate; extracts Bearer token, attaches DecodedIdToken to request.user
│   └── auth.module.ts
├── users/
│   ├── users.service.ts       ← findOrSync(firebaseUid, email, ...): unconditional Prisma upsert
│   ├── users.controller.ts    ← GET /api/users/me (guarded)
│   ├── dto/user-response.dto.ts
│   └── users.module.ts
└── common/
    └── decorators/
        └── current-user.decorator.ts  ← @CurrentUser() pulls request.user (DecodedIdToken)
```

### Prisma 7 specifics

- Schema: `backend/prisma/schema.prisma`
- Config: `backend/prisma.config.ts` (reads `DATABASE_URL` env var)
- Generated client: `backend/generated/prisma/` (gitignored; regenerate with `npx prisma generate`)
- Import path from `backend/src/**`: `import { ... } from '../../generated/prisma/client'`
- `PrismaService` uses `@prisma/adapter-pg` (PrismaPg) — composition, not class inheritance

### Frontend core structure

```
frontend/src/app/
├── app.config.ts          ← initializeApp(firebaseConfig); provideHttpClient(withInterceptors([authInterceptor]))
├── app.routes.ts          ← route definitions; use canActivate: [authGuard] for protected routes
├── core/
│   ├── services/
│   │   ├── auth.service.ts         ← user$: Observable<User|null> via onAuthStateChanged
│   │   └── user-profile.service.ts ← profile: Signal<UserProfile|null> via toSignal(switchMap(user$))
│   ├── interceptors/
│   │   └── auth.interceptor.ts     ← attaches Bearer token for requests to environment.apiBaseUrl; 401 → signOut + redirect
│   ├── guards/
│   │   └── auth.guard.ts           ← CanActivateFn; redirects to /login if user$ is null
│   └── models/
│       └── user.model.ts           ← UserProfile interface (matches backend UserResponseDto)
└── login/
    └── login.component.ts          ← standalone stub; calls AuthService.signIn()
```

### State management pattern

- `AuthService`: RxJS stream (`user$`) — source of truth for auth state
- `UserProfileService`: converts to Angular signal at boundary — `profile = toSignal(profile$, { initialValue: null })`
- Components consume `profile()` as synchronous signal, not Observable

### Environment config

- `frontend/src/environments/environment.ts` — `firebaseConfig` + `apiBaseUrl: 'http://localhost:3000'`
- `backend/.env` — `DATABASE_URL`, `FIREBASE_SERVICE_ACCOUNT_JSON` (full service account JSON as single-line string)
- Neither `.env` nor real Firebase config is committed (both in `.gitignore`)

---

## TypeScript Strict Mode

### Frontend — full strict

```json
"strict": true, "noImplicitOverride": true, "noPropertyAccessFromIndexSignature": true,
"noImplicitReturns": true, "noFallthroughCasesInSwitch": true,
"strictTemplates": true, "strictInjectionParameters": true, "strictInputAccessModifiers": true
```

Never loosen these flags. All template bindings must type-check. No `any`; prefer `unknown`.

### Backend — partial strict

```json
"strictNullChecks": true,
"noImplicitAny": false   // target: flip to true incrementally
```

Always handle `null | undefined` explicitly. Type all new code explicitly even though `noImplicitAny` is off.

---

## Code Style Guardrails

### Angular

- Standalone components only (`standalone: true`). Never create NgModules.
- SCSS only for component-level layout/positioning. No inline styles, no `.css` files under `src/app/`.
- Use `inject()` function for DI (not constructor injection) — be consistent within a feature.
- Lazy-load routes via `loadComponent` (not `loadChildren`).
- Generate components: `npm run ng -w frontend -- generate component path/to/name`

### Design System — spartan/ui (mandatory)

**All UI elements must use spartan/ui components.** Do not build custom interactive primitives.

- Design system: **spartan/ui** (`spartan.ng`) — Angular-native shadcn/ui port
- Styling: **Tailwind CSS** utility classes via `class` attribute
- Package pattern: `@spartan-ng/ui-<name>-helm` (Angular component) + `@spartan-ng/brain-<name>` (headless behavior)
- Install new components: `npx nx g @spartan-ng/ui:<name>` (or `npx spartan-cli add <name>` for non-Nx)

**Rules:**
- Use `HlmButtonComponent`, `HlmInputDirective`, `HlmCardComponent`, etc. — never raw `<button>`, `<input>` for interactive elements
- Compose Tailwind classes for layout/spacing; use spartan/ui tokens for color/variant
- All component SCSS files contain layout/positioning only — never override spartan/ui internals
- When adding a new UI feature, check `spartan.ng/docs` for the available component before building custom
- Installed spartan component wrappers live in `frontend/src/app/shared/ui/<name>/` — check there before installing a new one

### NestJS

- Controllers: HTTP routing only — no business logic.
- Services: all business logic lives here.
- DTOs in `<feature>/dto/` — use `class-validator` decorators.
- Common pipes/guards/interceptors in `src/common/`.
- Route paths: kebab-case plural nouns (`/api/user-profiles`).
- All controller methods must have explicit return types.
- New feature modules must be registered in `src/app.module.ts`.

---

## Verification — Hard Stop

Build and test must pass before any task is Done.

```bash
# After frontend changes
npm run build -w frontend    # must exit 0

# After backend changes
npm run build -w backend     # must exit 0

# Before marking Done
npm run build                # both layers
npm test                     # both suites
```

If build exits non-zero: stop, fix, re-run. Do not advance `ACTIVE_TASK.md` status.

### ACTIVE_TASK.md status gate

| Status | Condition |
|--------|-----------|
| `Planning` | No code written |
| `In Progress` | Code being written |
| `Verifying` | Code done; build/tests running |
| `Done` | `npm run build` exits 0 AND `npm test` exits 0 |

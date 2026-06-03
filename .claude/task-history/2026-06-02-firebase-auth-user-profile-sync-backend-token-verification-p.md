# ACTIVE_TASK

## Feature Title
Firebase Auth — User Profile Sync (Backend Token Verification + PostgreSQL Provisioning)

## Status
Done

---

## Decisions Log

| Branch | Decision |
|--------|----------|
| Postgres infra | `docker-compose.yml` at repo root with `postgres` service |
| ORM | Prisma — `prisma migrate dev` for migrations |
| Auth guard | Custom `CanActivate` — no Passport |
| API contract | `GET /api/users/me` — calls `findOrSync()` on every request |
| Firebase Admin init | `FirebaseAdminService` injectable — fail fast in constructor if env var missing/invalid |
| Upsert strategy | Unconditional Prisma `upsert` on `firebase_uid` — always mirrors Firebase claims |
| Frontend state | RxJS inside `AuthService`; `toSignal()` at `UserProfileService` boundary |
| Firebase client SDK | Raw `firebase` modular SDK — initialized in `app.config.ts` |
| Interceptor scope | URL prefix check against `environment.apiBaseUrl` |
| E2E auth testing | Mock `FirebaseAuthGuard` via NestJS test provider; guard unit-tested separately |
| Route protection | Functional `canActivate` guard — redirects to `/login` on null auth state |
| 401 handling | `authInterceptor` `catchError` — calls `signOut()` + `router.navigate(['/login'])` |
| Profile caching | None — fetch fresh on every `authState()` emission |

---

## Architecture Blueprint

### Data Model Changes

- [ ] Define `User` model in `backend/prisma/schema.prisma`:
  - `id` (String, `@id @default(uuid())`) — surrogate key
  - `firebaseUid` (String, `@unique`) — Firebase UID; primary upsert key
  - `email` (String, `@unique`) — from Firebase token claim
  - `displayName` (String?) — nullable; from Firebase token claim
  - `photoUrl` (String?) — nullable; from Firebase token claim
  - `createdAt` (DateTime, `@default(now())`) — first provisioned
  - `updatedAt` (DateTime, `@updatedAt`) — last synced

### NestJS Updates

- [ ] `docker-compose.yml` — `postgres:16` service; port 5432; env `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`
- [ ] Package: `firebase-admin` — server-side token verification
- [ ] Package: `prisma` + `@prisma/client` — ORM
- [ ] Service: `src/auth/firebase-admin.service.ts` — `@Injectable()`; reads `FIREBASE_SERVICE_ACCOUNT_JSON` from env; throws on startup if missing/invalid JSON; exposes `verifyIdToken(token: string): Promise<DecodedIdToken>`
- [ ] Guard: `src/auth/firebase-auth.guard.ts` — `CanActivate`; extracts `Authorization: Bearer <token>`; calls `FirebaseAdminService.verifyIdToken()`; attaches decoded claims to `request.user`; throws `UnauthorizedException` on invalid/missing token
- [ ] Module: `src/auth/auth.module.ts` — provides + exports `FirebaseAdminService` and `FirebaseAuthGuard`
- [ ] Decorator: `src/common/decorators/current-user.decorator.ts` — `@CurrentUser()` extracts `request.user` (decoded Firebase token) into controller params
- [ ] Service: `src/users/users.service.ts` — `findOrSync(firebaseUid, email, displayName?, photoUrl?): Promise<User>`; unconditional Prisma `upsert` on `firebaseUid`; `create` sets all fields; `update` overwrites `email`, `displayName`, `photoUrl`
- [ ] Controller: `src/users/users.controller.ts` — `@Get('me') @UseGuards(FirebaseAuthGuard)`; calls `usersService.findOrSync()` with `@CurrentUser()` claims; returns `UserResponseDto`
- [ ] DTO: `src/users/dto/user-response.dto.ts` — `id`, `firebaseUid`, `email`, `displayName`, `photoUrl`, `createdAt`, `updatedAt`
- [ ] Module: `src/users/users.module.ts` — imports `AuthModule`; provides `UsersService`
- [ ] Config: `src/app.module.ts` — import `AuthModule`, `UsersModule`; register `PrismaModule` (or inline `PrismaService`)
- [ ] Env: `FIREBASE_SERVICE_ACCOUNT_JSON` (JSON string), `DATABASE_URL` (`postgresql://...`) — required at runtime; never committed

### Angular Updates

- [ ] Package: `firebase` (modular SDK) — client-side Firebase Auth
- [ ] Init: `src/app/app.config.ts` — call `initializeApp(environment.firebaseConfig)`; register `provideHttpClient(withInterceptors([authInterceptor]))`
- [ ] Env: `src/environments/environment.ts` — add `firebaseConfig: { apiKey, authDomain, projectId, ... }` and `apiBaseUrl: 'http://localhost:3000'`
- [ ] Service: `src/app/core/services/auth.service.ts` — `getAuth()`, `signInWithPopup(new GoogleAuthProvider())`, `signOut()`; exposes `user$: Observable<User | null>` from `authState(auth)`
- [ ] Interceptor: `src/app/core/interceptors/auth.interceptor.ts` — functional interceptor; on request: if `request.url.startsWith(environment.apiBaseUrl)` attach `Authorization: Bearer <token>` from `auth.getIdToken()`; on response: `catchError` — if 401 call `auth.signOut()` then `router.navigate(['/login'])`
- [ ] Guard: `src/app/core/guards/auth.guard.ts` — functional `canActivate`; checks `AuthService.user$`; redirects to `/login` if null
- [ ] Service: `src/app/core/services/user-profile.service.ts` — subscribes to `AuthService.user$`; on non-null user calls `GET /api/users/me`; exposes `profile = toSignal(profile$, { initialValue: null })`
- [ ] Interface: `src/app/core/models/user.model.ts` — `UserProfile { id, firebaseUid, email, displayName?: string, photoUrl?: string, createdAt: string, updatedAt: string }`
- [ ] Routes: `src/app/app.routes.ts` — protected routes use `canActivate: [authGuard]`; add `/login` route for unauthenticated landing

---

## Task Checklist

### Infrastructure

- [x] Add `docker-compose.yml` at repo root — `postgres:16` service, port 5432, named volume for data persistence
- [x] Add `.env.example` at repo root documenting `DATABASE_URL`, `FIREBASE_SERVICE_ACCOUNT_JSON`, `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`
- [x] Start Postgres: `docker compose up -d` ✓
- [x] Verify connection: postgres container running ✓

### Database

- [x] Install Prisma + @prisma/client + @nestjs/config + firebase-admin (`npm install` complete)
- [x] Init Prisma: `npx prisma init` — created `backend/prisma/schema.prisma` + `backend/prisma.config.ts` + `backend/.env`
- [x] Set `DATABASE_URL` in `backend/.env` → `postgresql://postgres:postgres@localhost:5432/ai_native_harness`
- [x] Define `User` model in `backend/prisma/schema.prisma`
- [x] Run migration: `20260602144153_init_users` applied ✓
- [x] `users` table created ✓
- [x] Generate Prisma client: `npx prisma generate` → `backend/generated/prisma`

### Backend

- [x] All packages installed (`firebase-admin`, `prisma`, `@prisma/client`, `@nestjs/config`, `@prisma/adapter-pg`, `pg`)
- [x] Set `FIREBASE_SERVICE_ACCOUNT_JSON` in `backend/.env` ✓
- [x] Scaffold + implement `src/auth/firebase-admin.service.ts` — fail-fast constructor, `verifyIdToken()`
- [x] Implement `src/auth/firebase-auth.guard.ts` — custom `CanActivate`, no Passport
- [x] Implement `src/auth/auth.module.ts`
- [x] Implement `src/common/decorators/current-user.decorator.ts`
- [x] Scaffold + implement `src/users/users.service.ts` — unconditional Prisma `upsert` on `firebaseUid`
- [x] Implement `src/users/users.controller.ts` — `GET /api/users/me` with email guard + error logging
- [x] Implement `src/users/dto/user-response.dto.ts`
- [x] Implement `src/users/users.module.ts`
- [x] Implement `src/prisma/prisma.service.ts` + `src/prisma/prisma.module.ts` (`@Global()`)
- [x] Update `src/app.module.ts` — `ConfigModule`, `PrismaModule`, `AuthModule`, `UsersModule`
- [x] Write unit tests: `users.service.spec.ts` (3 tests), `firebase-auth.guard.spec.ts` (5 tests)
- [x] Write e2e test: `test/users.e2e-spec.ts` (2 tests, fully mocked)
- [x] `npm run build -w backend` — exit 0 ✓
- [x] `npm run test -w backend` — 11/11 pass ✓

### Frontend

- [x] Install `firebase@12` (raw modular SDK)
- [x] Create `src/environments/environment.ts` — `firebaseConfig` placeholders + `apiBaseUrl: 'http://localhost:3000'`
- [x] **USER ACTION** Replace placeholder values in `src/environments/environment.ts` with real Firebase project config
- [x] Update `src/app/app.config.ts` — `initializeApp()` at top level, `provideHttpClient(withInterceptors([authInterceptor]))`
- [x] Implement `src/app/core/services/auth.service.ts` — `user$` via `onAuthStateChanged`, `signIn()`, `signOut()`, `getIdToken()`
- [x] Implement `src/app/core/interceptors/auth.interceptor.ts` — Bearer token on `apiBaseUrl` requests + 401 → signOut + redirect
- [x] Implement `src/app/core/guards/auth.guard.ts` — `CanActivateFn`, redirects to `/login`
- [x] Implement `src/app/core/services/user-profile.service.ts` — `switchMap` → `GET /api/users/me` → `toSignal()`
- [x] Define `src/app/core/models/user.model.ts` — `UserProfile` interface
- [x] Implement `src/app/login/login.component.ts` — standalone stub with `signIn()` + error handling
- [x] Update `src/app/app.routes.ts` — `/login` lazy route, `authGuard` example
- [x] `npm run build -w frontend` — exit 0, zero strict-template errors ✓
- [x] `npm run test -w frontend` — 2/2 pass ✓

### Verification Gate

- [x] `npm run build` passes (both layers, zero errors) ✓
- [x] `npm run test` passes (backend 11/11 + frontend 2/2) ✓
- [x] Manual smoke test prerequisites complete (Docker ✓, Firebase credentials ✓, migration ✓, frontend config ✓)
- [x] Status → **Done** ✓

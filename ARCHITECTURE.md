# Architecture

## Core Stack

| Layer | Technology | Notes |
|-------|-----------|-------|
| Frontend | Angular 21 (standalone, signals, SCSS) | No NgModules |
| Backend | NestJS 11 (REST) | Port 3000 |
| ORM | Prisma 7 + `@prisma/adapter-pg` | Composition, not inheritance |
| Auth | Firebase Auth (Google popup) + firebase-admin | Client + server-side token verification |
| Database | PostgreSQL 16 (Docker) | Port 5432 |

---

## Authenticated Request Flow

```
Browser
  → Firebase signInWithPopup (Google)
  → Angular AuthService.getIdToken()
  → authInterceptor attaches Bearer token to requests matching apiBaseUrl
  → NestJS FirebaseAuthGuard.canActivate() calls firebase-admin verifyIdToken()
  → @CurrentUser() decorator injects DecodedIdToken into handler
  → UsersController.getMe()
  → UsersService.findOrSync() — Prisma upsert on firebaseUid
  → PostgreSQL users table
  → UserResponseDto back to Angular UserProfileService
```

On 401 from backend: authInterceptor calls `signOut()` and redirects to `/login`.

---

## Database Schema

Single table — `users`:

| Column | Type | Constraint |
|--------|------|------------|
| `id` | String (UUID) | PK, auto-generated |
| `firebaseUid` | String | UNIQUE — join key to Firebase |
| `email` | String | UNIQUE |
| `displayName` | String? | nullable |
| `photoUrl` | String? | nullable |
| `createdAt` | DateTime | auto |
| `updatedAt` | DateTime | auto |

Firebase `uid` is the stable external identifier. Internal `id` is a UUID for future relational use.

---

## Backend Module Map

```
AppModule
├── ConfigModule (global)
├── PrismaModule (global) → PrismaService
│     wraps PrismaClient via PrismaPg adapter
│     exposes: .user (only model today)
├── AuthModule → FirebaseAdminService, FirebaseAuthGuard
│     FirebaseAdminService: verifyIdToken(); throws at startup if FIREBASE_SERVICE_ACCOUNT_JSON missing
│     FirebaseAuthGuard: CanActivate; attaches DecodedIdToken to request.user
└── UsersModule → UsersController, UsersService
      GET /api/users/me — requires FirebaseAuthGuard
      UsersService.findOrSync() — upsert by firebaseUid
```

`AppController` / `AppService` are scaffold stubs — no production use.

---

## Frontend Module Map

```
app.config.ts
  initializeApp(firebaseConfig)
  provideHttpClient(withInterceptors([authInterceptor]))
  provideRouter(routes)

app.routes.ts
  /           → redirect to /login
  /login      → LoginComponent (lazy)
  (protected routes use canActivate: [authGuard] — none active yet)

core/
  AuthService          — signals: user, loading, authenticated; Google popup sign-in
  UserProfileService   — calls GET /api/users/me; profile signal (UserProfile | null)
  authInterceptor      — attaches Bearer token; 401 → signOut + redirect
  authGuard            — CanActivateFn; blocks if !user()

shared/ui/             — spartan/ui wrappers already installed:
  button/              HlmButtonDirective
  card/                HlmCardComponent
  utils/cn.ts          Tailwind class merge helper
```

`AuthService` uses signals throughout (not RxJS Observables) — `user`, `loading`, `authenticated` are readonly signals.

---

## Architectural Decisions (ADRs)

| ID | Decision | Reason |
|----|----------|--------|
| ADR-001 | Firebase `uid` as unique key in `users` table | Strict 1:1 mapping; avoids UUID generation on first login |
| ADR-002 | Prisma 7 over TypeORM | Better type safety, schema-first migrations, Prisma Studio |
| ADR-003 | Angular signals over RxJS in AuthService | Simpler state model; no subscription management in components |
| ADR-004 | Unconditional upsert on every `/api/users/me` call | Keeps profile data (email, photo) in sync without a separate sync endpoint |

*Append new ADRs here after each `/grill-me` planning session.*

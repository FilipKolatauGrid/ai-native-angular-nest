# ACTIVE_TASK

## Feature Title
Angular Authentication Layer — Signal-Based Auth State + spartan/ui Setup

## Status
Done

---

## Decisions Log

| Branch | Decision |
|--------|----------|
| `user$` removal | Remove entirely; consumers use `toObservable(authService.user)` |
| Signal shape | `user: Signal<User\|null>`, `loading: Signal<boolean>`, `authenticated: computed<boolean>` |
| Auth Guard | `toObservable(user).pipe(skipWhile(() => loading()), take(1), map(...))` |
| Error handling | `onAuthStateChanged` error → `_user.set(null)`, `_loading.set(false)`, `console.error` |
| Testing | Mock `getAuth()` + `onAuthStateChanged`; unit test signals via callback invocation |
| `loading` scope | Initial Firebase session restoration only |
| Interceptor | No change — uses `getIdToken()` directly |
| `UserProfileService` | `authService.user$` → `toObservable(authService.user)` |
| Tailwind version | v3 — full spartan/ui compatibility |
| Dark mode | `class` strategy — runtime toggle possible |
| Install method | Manual `npm install @spartan-ng/ui-*-helm` packages |
| CSS variables | In `styles.scss` after Tailwind directives |
| Component scope | Minimal: `button` + `card` only now; add per-feature |
| LoginComponent layout | Centered card, app name, "Sign in with Google" button |
| Loading state UX | Button disabled + spinner while `loading()` is true |

---

## Architecture Blueprint

### Data Model Changes
N/A — no changes required.

### NestJS Updates
N/A — no changes required.

### Angular Updates

**Phase 1 — Tailwind v3 + spartan/ui**
- [ ] Install Tailwind v3 + deps
- [ ] Create `frontend/tailwind.config.js` with `darkMode: 'class'`, content paths
- [ ] Add Tailwind directives + spartan/ui CSS variables to `styles.scss`
- [ ] Install `@spartan-ng/ui-button-helm` + `@spartan-ng/ui-card-helm`

**Phase 2 — AuthService signal refactor**
- [ ] Rewrite `auth.service.ts`: signals replace `user$`; `onAuthStateChanged` populates signals
- [ ] Update `user-profile.service.ts`: `toObservable(authService.user)`
- [ ] Update `auth.guard.ts`: `skipWhile(() => authService.loading())` before `take(1)`
- [ ] Add `auth.service.spec.ts`: mock Firebase, unit test signal state transitions

**Phase 3 — LoginComponent rebuild**
- [ ] Rebuild with `HlmCard` + `HlmButton` — centered viewport card
- [ ] Bind `[disabled]="authService.loading()"` + spinner icon
- [ ] Handle `signIn()` error inline

---

## Task Checklist

### Phase 1 — Tailwind + spartan/ui

- [ ] `npm install -D tailwindcss@3 autoprefixer --prefix frontend`
- [ ] Create `frontend/tailwind.config.js`
- [ ] Update `frontend/src/styles.scss` — Tailwind directives + spartan/ui CSS vars
- [ ] `npm install @spartan-ng/ui-button-helm @spartan-ng/ui-card-helm class-variance-authority tailwind-merge lucide-angular --prefix frontend`
- [ ] Verify Tailwind classes render in browser

### Phase 2 — Signal Refactor

- [ ] Rewrite `src/app/core/services/auth.service.ts`
- [ ] Update `src/app/core/services/user-profile.service.ts`
- [ ] Update `src/app/core/guards/auth.guard.ts`
- [ ] Write `src/app/core/services/auth.service.spec.ts`
- [ ] `npm run build -w frontend` — exit 0
- [ ] `npm run test -w frontend` — pass

### Phase 3 — LoginComponent

- [ ] Rebuild `login.component.ts` + `.html` — spartan/ui card + button
- [ ] `npm run build -w frontend` — exit 0

### Verification Gate

- [ ] `npm run build` passes (both layers)
- [ ] `npm test` passes (both suites)
- [ ] Manual: page refresh → loading briefly → resolved auth state → sign in works
- [ ] Set Status → **Done**

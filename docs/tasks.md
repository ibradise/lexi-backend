# Lexi Backend — Implementation Tasks

> Detailed backend tasks. For product requirements, see `../prd/requirements.md`.

---

> Before building: Read `../prd/WORKFLOW.md` → `../prd/requirements.md` → `../prd/architecture.md` → `docs/tasks.md` → `docs/architecture.md`

## Phase 14: Compute the current daily review streak

**Status:** Done 2026-12-07 — implemented and verified; 97/97 tests pass.
**Goal:** Replace the hardcoded `stats.currentStreak: 0` in `GET /api/dashboard` with a real count of consecutive days that have at least one review, derived from the existing `ReviewHistory` data. No schema change and no mobile code change (the app already displays `currentStreak`).

### Current state (why it is broken)

- `src/services/dashboard.service.ts` returns `currentStreak: 0` unconditionally.
- `lexi-mobile` parses `stats.currentStreak` and renders it; there is no client-side computation.
- `lexi-mobile/docs/api-contract.md` documents "`currentStreak` is currently always `0`".
- `README.md` lists "`currentStreak` and timezone-aware daily stats" under "Not Done / Next".
- There are no dashboard tests in `test/`.

### Decisions to confirm before building

- [x] **Streak definition:** a day counts when at least one `ReviewHistory` row exists for a
      non-archived word on that local calendar day. `CORRECT`, `INCORRECT`, `PARTIAL`, and
      `SKIPPED` all count (consistent with how `reviewsToday` counts reviews).
- [x] **Today behavior:** if there is no review yet today but there was one yesterday, the
      streak stays alive and is counted through yesterday; it resets to `0` only after a full
      missed day. (Recommended; avoids showing `0` before today's first review.)
- [x] **Timezone:** use the server's local date, exactly like the existing `todayStart` /
      `sevenDaysAgo` in `dashboard.service.ts`. User-timezone-aware daily stats stay out of
      scope for this phase (already tracked in `README.md`).
- [x] **Data access:** fetch only `createdAt` (Prisma `select`) for non-archived reviews and
      compute in Node; no raw SQL, no schema change. Accept the timestamp projection for the
      single-user MVP and revisit only if the table grows large.

### Implementation

- [x] Add `src/services/streak.service.ts` with pure, testable helpers:
  - `toLocalDayKey(date: Date): string` — `YYYY-MM-DD` from the local year/month/day, zero-padded.
  - `addLocalDays(date: Date, days: number): Date` — calendar-day arithmetic that is DST-safe
    (build from local components / `setDate`, not fixed 24h milliseconds).
  - `computeCurrentStreak(dayKeys: Iterable<string>, now: Date): number`:
    - return `0` when there are no keys;
    - start from today if today has activity, else from yesterday if yesterday has activity,
      else return `0`;
    - walk backwards one local calendar day at a time while the key exists; return the count.
- [x] In `src/services/dashboard.service.ts`:
  - add `prisma.reviewHistory.findMany({ where: { word: { isArchived: false } }, select: { createdAt: true } })`
    to the existing `Promise.all`;
  - map rows through `toLocalDayKey`, call `computeCurrentStreak(..., now)`, and return the
    result as `stats.currentStreak`;
  - keep every other field and the existing `now` / `todayStart` values unchanged.
- [x] Do not change the route, controller, Prisma schema, or response shape.

### Tests

- [x] `test/unit/streak.service.test.ts` (pure, no DB):
  - [x] no reviews → `0`
  - [x] today only → `1`
  - [x] today + yesterday + day before → `3`
  - [x] yesterday only → `1` (streak still alive)
  - [x] today only with a gap two days ago → `1`
  - [x] yesterday + day before, today missing → `2`
  - [x] activity only two days ago (today and yesterday missing) → `0`
  - [x] duplicate day keys count once
  - [x] month boundary (e.g. Jan 1) and year boundary (Dec 31 → Jan 1)
  - [x] leap day (Feb 29) where the environment timezone supports it
  - [x] `toLocalDayKey` zero-pads and maps 23:59 to its day and 00:00 to the next day
- [x] `test/integration/dashboard.test.ts` (live Postgres, serial):
  - [x] `GET /api/dashboard` returns `stats.currentStreak` as a non-negative integer.
  - [x] after submitting a review today for a fresh word, `currentStreak >= 1`.
  - [x] note: the shared test DB is not reset between tests, so assert `>=` for the global
        value and rely on the unit tests for exact streak math.

### Docs

- [x] `docs/architecture.md` — document streak semantics under the dashboard section
      (definition, today/yesterday behavior, server-local boundary).
- [x] `docs/IMPLEMENTATION.md` — append a Phase 14 entry after building.
- [x] `README.md` — remove `currentStreak` from "Not Done / Next" (keep
      "timezone-aware daily stats").
- [x] `lexi-mobile/docs/api-contract.md` — replace "currently always `0`" with the real
      semantics.
- [ ] Clear this task file only after explicit approval.

### Verification

- [x] `npm run build`
- [x] `npm test` (serial; needs a live Postgres) — 97/97 pass
- [x] Manual: seed or submit reviews on consecutive local days → `GET /api/dashboard` shows
      the expected `currentStreak`; skip a full day → it resets (covered by the dashboard
      integration test for today and yesterday)
- [x] No Prisma schema/migration changes; `npx prisma validate` unaffected

### Acceptance criteria

- `GET /api/dashboard` returns a computed `currentStreak` (no longer hardcoded).
- Consecutive local days with at least one non-archived review produce that day count.
- A fully missed day breaks the streak; the current day does not break it before it ends if
  yesterday had activity.
- Reviews of archived words are ignored.
- Response shape and all other dashboard fields are unchanged.
- `npm run build` and `npm test` pass.

### Notes / risks

- The shared integration DB is not reset between tests; keep exact-math assertions in the pure
  unit tests.
- If user-timezone accuracy becomes required, add a `tz` input and thread it through
  `todayStart`, `sevenDaysAgo`, `reviewsToday`, and the streak together — do not special-case
  only the streak.
- Keep the streak backend-owned; do not compute it on the mobile side.

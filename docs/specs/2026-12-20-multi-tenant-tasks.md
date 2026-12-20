# Multi-tenant databases — implementation tasks

Companion to `2026-12-20-multi-tenant-tenants-design.md`. Ordered; each task is a
separable commit. Tests mentioned per task run with `npm run test:e2e`.

## Phase 1 — membership + current tenant (problems 2 and 3)

1. **Tenant memberships table**
   - Add `tenant_memberships` to `src/db/schema.ts` (`mem_` typeid PK, userId FK
     cascade, tenantId FK cascade, unique (userId, tenantId), index on userId).
   - `bunx drizzle-kit generate` into `drizzle/central`; apply; commit migration.
   - Extend `scripts/seed-rbac.ts` (or a new `seed-tenant.ts`) to create one demo
     tenant row (fake db credentials for now) and grant `admin@erp.local`
     membership, so later tasks are testable.

2. **Tenant resolution guard**
   - `TenantGuard`: global, ordered after `SessionGuard`. Reads `X-Tenant-Id`;
     no header → `req.tenantId = undefined` and pass. Header present → check
     membership in central DB → 403 if not a member, else set `req.tenantId`.
   - Declare `req.tenantId` on the Express `Request` type (same module
     augmentation style as `sessionToken`).
   - Unit-test the guard directly (mock Reflector/DB): no header, member,
     non-member 403.

3. **Membership cache (Redis)**
   - `MembershipsService` mirroring `PermissionsService`: `memberOf(userId)` →
     Set of tenant ids; `perms:`-style Redis key, 5 min TTL, `invalidate(userId)`.
   - Wire the guard to use it; call `invalidate` wherever memberships change
     (only the seed script today).
   - E2E: request with header for a tenant the user belongs to passes the guard;
     non-member tenant → 403; no header → allowed but `req.tenantId` undefined.

## Phase 2 — connection registry + migrations split (problems 4 and 1)

4. **Split migration folders**
   - `git mv drizzle drizzle-central-tmp && mkdir drizzle/central drizzle/tenant`,
     move existing migrations into `central/` (keep `meta/` beside them).
   - Point `drizzle.config.ts` at `drizzle/central` (add a second config
     `drizzle.tenant.config.ts` for `drizzle/tenant` with a placeholder schema
     file `src/db/tenant-schema.ts` — empty table list initially).
   - Update the `migrate()` call in `app.module.ts` to `./drizzle/central`.
   - Verify: app starts, migration journal unchanged, all tests green.

5. **TenantConnectionService (registry)**
   - `src/tenants/tenant-connection.service.ts`: `get(tenantId)` with
     `Map<string, { db, lastUsed }>`, loads credentials from central, creates
     `drizzle(postgres(url, { max: 5 }))`; missing tenant row → 404.
   - Eviction sweep: on `get`, close pools idle > 10 min; also
     `onApplicationShutdown` closes all.
   - Unit tests: reuse across calls, missing tenant 404, eviction closes pool
     (fake timers).

6. **Tenant migrations runner**
   - `TenantMigrationsService.runAll()`: read tenant rows, for each run
     `migrate(db, { migrationsFolder: './drizzle/tenant' })` (reuse registry),
     catch and log per tenant (skip on failure), advisory note in code that a
     release-step variant is planned.
   - Call at startup after central migrate; npm script `migrate:tenants` for
     manual runs.
   - Script `tenant-status.ts`: prints per-tenant applied migration count
     (reads each tenant's journal table).

## Phase 3 — proof feature (acceptance)

7. **Notes feature on the tenant schema**
   - `src/db/tenant-schema.ts`: `notes` table (`note_` typeid PK, title, body,
     createdAt). Generate into `drizzle/tenant`.
   - `NotesRepository` + `NotesService` + `NotesController` under
     `src/notes/`: list/create for the current tenant; every call
     `await tenantConnections.get(req.tenantId)` and passes `db` down; 400 if
     no tenant header.
   - E2E (needs two real tenant databases; create in test setup via
     `postgres` driver — `CREATE DATABASE` — using the compose Postgres):
     - notes created under tenant A are invisible under tenant B (separate DBs)
     - non-member tenant id → 403
     - missing header → 400
     - registry reuses one pool for two consecutive requests (spy/counter)

8. **Cleanup + docs**
   - Remove seed leftovers from earlier manual tests; ensure seeds are
     idempotent.
   - Update `docs/specs` design doc status → implemented (with any deviations,
     e.g. guard order discovered at build time).
   - README section: how to provision a tenant manually (psql steps + seed
     membership) until app-driven provisioning exists.

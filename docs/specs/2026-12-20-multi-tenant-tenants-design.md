# Multi-tenant databases — design

Date: 2026-12-20
Status: approved by the owner (approaches discussed in conversation, header-based switching, manual provisioning)

## Intent and the why

Every business (tenant) gets its own PostgreSQL database for all business data — production records, transactions, and anything else tenant-scoped. The central database keeps only shared identity data: users, sessions, permissions, roles, tenants themselves, and memberships. A user can belong to several tenants and switches between them per request; the app must route each request's business queries to the right database without leaking data across tenants and without creating unbounded connections or RAM use.

## Goals

- Business data of tenant A can never reach tenant B: separate databases, every business query goes through the tenant's connection.
- A user sees only tenants they are a member of.
- Every request resolves "which tenant is the user working in" from a header.
- Migrations run against every tenant database consistently and fail-proof, never touching the central schema.
- Connection count and RAM stay bounded regardless of tenant count.

## Non-goals (for this iteration)

- Tenant self-service creation through the app: provisioning is manual for now (a script or psql). The design leaves a clean seam to add app-driven provisioning later.
- Sharding, read replicas, cross-tenant analytics, per-tenant encryption keys.

## Constraints

- Existing stack: NestJS, Drizzle ORM (`drizzle-orm/node-postgres`), central DB already holds `users`, `sessions`, `permissions`, `roles`, `role_permissions`, `user_roles`, `tenants` (with `db_host`, `db_port`, `db_name`, `db_user`, `db_password` columns ready).
- Session auth via http-only cookie; `SessionGuard` resolves `req.user` from Redis/central DB.
- Tenant DB credentials live in the central `tenants` row (not per-request config).

## Approaches considered

### 1. Connection pool registry (chosen)

One central pool (already exists). Per tenant, a lazily created `NodePgDatabase` with a small pool, held in a `Map<tenantId, db>`. Idle pools evicted after a timeout. Requests ask a service for the tenant's `db` and pass it into repositories.

- Why: predictable memory (pools are closed when idle), no connection-per-request churn, no cross-tenant leakage, works with transactions per tenant.
- Trade-off: repositories take a `db` parameter instead of a global injected client; every business query site changes shape once.

### 2. Schema-per-tenant in one database

Rejected: does not satisfy the requirement that business data lives in physically separate databases; row-level isolation relies on discipline, a bug leaks data; backing up/restoring one tenant is awkward.

### 3. Connection per request

Rejected: TCP+TLS handshake and auth per request, exhausting Postgres connection limits under load.

### 4. Search-path switching on one pool

Rejected: session state (`SET search_path`) is per-connection; pooled connections make that a race. Also fails the separate-databases requirement.

## The design

### A. Tenant membership and current-tenant resolution (problems 2 and 3)

New central table `tenant_memberships`:

- `id` — `mem_` typeid primary key
- `userId` — FK to users, `ON DELETE cascade`
- `tenantId` — FK to tenants, `ON DELETE cascade`
- unique index on (`userId`, `tenantId`)
- index on `userId` (list a user's tenants fast)

Resolution per request:

1. The client sends `X-Tenant-Id: <tenant id>` header (the frontend will have a tenant switcher).
2. A global `TenantGuard` (runs after `SessionGuard`, before/with `AuthorizationGuard` ordering to be verified at build time):
   - No header → request proceeds without a tenant; `req.tenantId` is undefined. Routes that need a tenant read it and answer 400 "Tenant header required" if missing.
   - Header present → look up membership of `req.user.id` in that tenant (central DB; membership checks can also be cached in Redis like permissions, same pattern, invalidated on membership change).
   - Not a member → 403 "Not a member of this tenant".
   - Member → `req.tenantId = <id>`, request continues.

Business endpoints declare they need a tenant (a decorator or simply reading `req.tenantId`); the guard's membership check is the only place tenant access is decided.

### B. Connection registry (problem 4)

`TenantConnectionService` (singleton):

- `Map<string /* tenantId */, NodePgDatabase>`
- `get(tenantId)`: cache hit → return. Miss → load the tenant row from central (credentials), create `drizzle(postgres(url, { max: 5 }))`, store, return. Tenant row missing → 404.
- Eviction: track last-used per entry; a lazy sweep (on each `get`, or a `setInterval` of a few minutes) closes pools unused for ~10 minutes (`pool.end()`), removing them from the map. Bounded: RAM scales with *active* tenants in the last 10 minutes, not total tenants.
- App shutdown closes everything (`onApplicationShutdown`).

Repositories for business data become classes taking `db: NodePgDatabase` per call site:

```typescript
// signature shape, not final code
class InvoicesRepository {
  list(db: Database, tenantId: string) { return db.select()... }
  async createInTransaction(db: Database, data) {
    return db.transaction(async (tx) => { ... });
  }
}
```

Services get the db via `await tenantConnections.get(req.tenantId)` and pass it down. Central repositories (users, sessions, RBAC, tenants, memberships) keep the injected central `Database` unchanged.

### C. Tenant-aware migrations (problem 1)

`TenantMigrationsService`, run at app startup (and exposed as an npm script for manual/CI runs):

1. Read all tenant rows from the central DB (their connection strings).
2. For each tenant, open a short-lived connection (or reuse the registry's), run `migrate(db, { migrationsFolder: './drizzle/tenant' })`.
3. Each tenant database carries its own `drizzle.__drizzle_migrations` journal inside it, so tracking is per-database: a migration applied to tenants 1–3 but not yet 4 runs only on 4. The central database uses its own separate folder and journal — the existing `migrate()` in `app.module.ts` keeps pointing at the central folder, renamed `./drizzle/central`.

Folders:

- `drizzle/central` — identity schema (users, tenants, sessions, RBAC, memberships). Existing migrations move here; the journal already in the central DB matches.
- `drizzle/tenant` — business schema, starts empty with a placeholder first migration; every business table lands here.

Failure handling: a tenant whose migration fails is logged loudly and skipped (the app still starts; that tenant's requests fail until fixed). No partial cross-tenant state: each tenant migrates in its own transaction per migration file, which drizzle does by default. A `tenant_migrations_status` script lists per-tenant applied/pending counts for operations.

Multi-instance deploys: for now, single instance — startup migrations are fine. When multi-instance becomes real, move tenant (and central) migration to a release step script guarded by a Postgres advisory lock; the service is written so the loop body is callable outside startup.

## What is left to the builder

- Exact ordering of global guards (`SessionGuard` → `TenantGuard` → `AuthorizationGuard`) verified at build time with tests.
- Whether membership checks cache in Redis from day one (recommended: yes, reuse the `PermissionsService` pattern) or start as a central query with the cache added later — builder's call, note it in the PR.
- Naming of the business-schema placeholder migration and the eviction constants (10 min idle, pool max 5, sweep interval).
- Seed script for a demo tenant + membership so the flow is testable end-to-end manually.
- Tests: membership denial (403), tenant header resolution, connection reuse across requests, eviction closes idle pool, tenant migration journal isolation (two tenants, apply to one).

## First business feature (acceptance of the whole design)

A trivial `notes` feature (tenant-scoped CRUD) built on `drizzle/tenant` schema, exercising: header → guard → registry → repository with `db` parameter → row visible only in that tenant's DB. This is the check that all four problems are actually solved; remove or keep it as the pattern reference afterwards.

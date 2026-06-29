---
title: 'Fix Admin Local Login Env'
type: 'bugfix'
created: '2026-06-29'
status: 'done'
route: 'one-shot'
---

# Fix Admin Local Login Env

## Intent

**Problem:** Local admin access failed because the server runtime did not receive required environment variables, and the seeded login flow exposed a duplicated redirect `Location` header after authentication.

**Approach:** Add local `.env` values and a Docker-backed PostgreSQL dev database, load `.env` into the server env validator, run migrations, seed a bootstrap Admin account, and keep the login redirect single-valued while preserving Better Auth cookie headers.

## Suggested Review Order

**Runtime Environment**

- Load local `.env` before validating server-side config.
  [`env.ts:1`](../../src/config/env.ts#L1)

- Confirm required database/auth variables exist for local dev.
  [`.env:1`](../../.env#L1)

**Authentication Redirect**

- Preserve cookies while preventing duplicated `Location` headers.
  [`login.astro:67`](../../src/pages/admin/login.astro#L67)

**Verification**

- Run `npm run check`; expected: 0 errors, warnings and hints.
- Run `npm run build`; expected: successful Astro server build.
- Smoke login at `http://localhost:4321/admin/login` using the local bootstrap Admin; expected: redirect to `http://localhost:4321/admin`.

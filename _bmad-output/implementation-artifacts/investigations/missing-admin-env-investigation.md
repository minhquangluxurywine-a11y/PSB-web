# Investigation: Missing Admin Server Env

## Hand-off Brief

1. **What happened.** Browser admin access fails because required server environment variables are absent from local `process.env`.
2. **Where the case stands.** Root cause is confirmed: `.env` is missing, while `src/config/env.ts` requires `DATABASE_URL`, `BETTER_AUTH_SECRET`, and `BETTER_AUTH_URL`.
3. **What's needed next.** Create a local `.env` with a real PostgreSQL `DATABASE_URL`, a non-example 32+ character Better Auth secret, and the local auth origin, then restart the dev server.

## Case Info

| Field | Value |
| --- | --- |
| Ticket | N/A |
| Date opened | 2026-06-29 |
| Status | Concluded |
| System | Windows / PowerShell local dev |
| Evidence sources | User error message, source env schema, repo env example, README, filesystem check |

## Problem Statement

User reported browser error: `Invalid server environment: DATABASE_URL: Invalid input: expected string, received undefined; BETTER_AUTH_SECRET: Invalid input: expected string, received undefined; BETTER_AUTH_URL: Invalid input: expected string, received undefined`.

## Evidence Inventory

| Source | Status | Notes |
| --- | --- | --- |
| User error message | Available | Exact missing variables match server env schema. |
| `src/config/env.ts` | Available | Required server variables are defined and the thrown error string is generated here. |
| `.env.example` | Available | Lists the required local variables. |
| README | Available | Documents copying `.env.example` to `.env` and filling server variables. |
| `.env` | Missing | Filesystem check showed `.env missing`. |

## Confirmed Findings

### Finding 1: Admin runtime requires three server env vars

**Evidence:** `src/config/env.ts:46`, `src/config/env.ts:47`, `src/config/env.ts:48`, `src/config/env.ts:51`

**Detail:** `serverEnvSchema` requires `DATABASE_URL`, `BETTER_AUTH_SECRET`, and `BETTER_AUTH_URL`.

### Finding 2: The observed browser error is thrown by env validation

**Evidence:** `src/config/env.ts:67`, `src/config/env.ts:73`

**Detail:** `getServerEnv()` validates `process.env` and throws `Invalid server environment: ...` when required variables are missing or invalid.

### Finding 3: Local `.env` file is absent

**Evidence:** Shell check returned `.env missing`.

**Detail:** Astro has no local file to load the required values from.

### Finding 4: Repo documents the expected local setup

**Evidence:** `.env.example:1`, `.env.example:2`, `.env.example:3`, `README.md:29`, `README.md:30`, `README.md:31`

**Detail:** Local admin setup expects a PostgreSQL URL, Better Auth secret, and Better Auth origin in `.env`.

## Deduced Conclusions

### Deduction 1: This is local configuration, not an admin route bug

**Based on:** Findings 1-4

**Reasoning:** The failing variables are read before admin data access can succeed, and the local `.env` file is missing.

**Conclusion:** Creating a valid `.env` and restarting `npm run dev` should resolve the reported validation error.

## Source Code Trace

| Element | Detail |
| --- | --- |
| Error origin | `src/config/env.ts:73` |
| Trigger | Server code calls `getServerEnv()` while rendering/admin DB/auth paths execute |
| Condition | Required env vars are undefined because `.env` is absent |
| Related files | `.env.example`, `README.md`, `drizzle.config.ts`, `src/db/client.ts`, `src/server/auth/config.ts` |

## Conclusion

**Confidence:** High

The root cause is confirmed: local server environment variables are missing. The project requires `.env` values for PostgreSQL and Better Auth before admin pages can run.

## Recommended Next Steps

### Fix direction

Create `.env` from `.env.example`, replace the example Better Auth secret with a real 32+ character value, set `BETTER_AUTH_URL` to the origin used in the browser, and set `DATABASE_URL` to a reachable PostgreSQL database.

### Diagnostic

After creating `.env`, restart the dev server. If the next error is a database connection error, the env validation is fixed and PostgreSQL setup/credentials are the remaining issue.

## Reproduction Plan

1. Remove or omit `.env`.
2. Start `npm run dev`.
3. Open `/admin`.
4. Observe `Invalid server environment` for missing required variables.

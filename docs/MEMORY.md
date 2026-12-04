# PROJECT MEMORY

## Current State
- **Current backend status:** Complete MVP backend implemented in `backend/src/` (Express + TypeScript + MongoDB/Mongoose) and verified (type-check, 10/10 tests against MongoDB 8.3, frontend `tsc` + Vite build).
- **Current module:** All Phase 1 MVP modules completed on MongoDB.
- **Current implementation phase:** Phase 1 Complete — Ready for Pilot / Render Deployment.

## Completed
- `/docs` AI context system (15 files including `MEMORY.md`).
- Config, structured logger with secret redaction, Mongoose schemas + indexes + append-only `AuditLog` hooks, and pilot seed (`NIT Trichy`, `user-vikram` demo OTP `123456`).
- Security & validation middlewares (`AppError`, CORS, security headers, rate limiter, `requireAuth`, `requireNotSuspended`, `requireVerifiedStudent`, `requireAdmin`).
- Auth & verification (`register`, `login`, `logout` with `jti` revocation, `verify`, `resend-otp`, `forgot-password`, `reset-password`, dev-only `demo-switch`), plus `LogVerificationDeliveryAdapter` and `tokenCleanup.job.ts`.
- Colleges, categories, user profile/privacy, magic-byte validated local image uploads (`/api/v1/uploads/images`, `/uploads/*`).
- Campus-scoped listings CRUD/draft/publish/soft-delete, search/filter/sort/pagination, and saved wishlist.
- Interaction requests, atomic `BEGIN IMMEDIATE` reservation conflict prevention, cancellation release, two-sided handover confirmation, and idempotent canonical `CompletionRecord`s.
- Non-blocking in-app notifications, deduplicated reports, and admin console (overview/MSRRT + category analytics, policy toggle, listing moderation, immutable report resolution, user suspend/reinstate, categories, append-only audit logs).
- React frontend connected via `src/api/client.ts` and Vite proxy.

## In Progress
- None (all known MVP backend tasks complete).

## Important Decisions
- `DEC-007` (supersedes `DEC-001` DB): Node.js v24 + Express + TypeScript + MongoDB + Mongoose (`MONGODB_URI` required in production), using unique indexes and atomic `findOneAndUpdate` preconditions for reservations/completions.
- `DEC-002`: Password + HMAC-SHA256 JWT Bearer auth + single-use SHA-256 OTP/reset tokens, plus dev-only `POST /api/v1/auth/demo-switch` (`404` when `NODE_ENV=production`).
- `DEC-003`: Local disk image uploads (`backend/uploads/`) with magic-byte + 3 MB validation alongside frontend presets/SVG keys.
- `DEC-005`: Offset/limit pagination (`page`, `limit`) with `{ success: true, data, meta }`.
- `DEC-006`: Soft deletion (`status = 'Removed'`) for listings; SQLite triggers enforce append-only `audit_logs`.

## Important Constraints
- Zero payments, escrow, shipping, commissions, or real-time chat in MVP (PRD §4.3, §8.2).
- Never claim unverified CO2/landfill/water savings (`FR-ANALYTICS-03`).
- Never expose `passwordHash`, JWT secret, OTPs, or stack traces in production responses.
- Never trust client-supplied `userId`, `role`, `college`, or `ownerId` over authenticated JWT user.

## Known Issues
- External email/SMS provider is not configured (PRD Q-02/§16 OPEN); OTP/reset delivery uses `LogVerificationDeliveryAdapter` until production credentials are provided.

## Next Actions
- Configure production `JWT_SECRET` and institutional email/OTP provider credentials (`VerificationDeliveryAdapter`) before pilot deployment.

## Important Files
- `backend/src/app.ts` — Express app composition root & route wiring.
- `backend/src/server.ts` — HTTP server bootstrap, cleanup job, graceful shutdown.
- `backend/src/config/database.ts` — SQLite schema, triggers, `withTransaction`.
- `backend/src/config/seed.ts` — Pilot seed data (`NIT Trichy`).
- `backend/src/integrations/notificationDelivery.ts` — Pluggable OTP/reset delivery adapter.
- `backend/src/jobs/tokenCleanup.job.ts` — Periodic expired token cleanup job.
- `backend/src/middlewares/auth.middleware.ts` — JWT verification & RBAC guards.
- `backend/src/services/*.ts` — Core business rules & state machines.
- `src/api/client.ts` — Frontend API client talking to `/api/v1/*`.
- `docs/API_CONTRACT.md` & `docs/DATABASE.md` — Canonical API and DB specs.

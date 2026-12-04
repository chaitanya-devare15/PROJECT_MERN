# Changelog

## [2026-12-04]

### Added
- Created `/docs` AI context system (`CONTEXT.md`, `REQUIREMENTS.md`, `ARCHITECTURE.md`, `API_CONTRACT.md`, `DATABASE.md`, `DECISIONS.md`, `BUSINESS_RULES.md`, `SECURITY.md`, `ERROR_HANDLING.md`, `VALIDATION.md`, `TESTING.md`, `DEPLOYMENT.md`, `CHANGELOG.md`, `TODO.md`).
- Implemented layered Express + TypeScript + SQLite (`node:sqlite`) backend under `backend/src/` covering auth/OTP verification, profiles/privacy, colleges, categories, image uploads, listings/discovery, saved wishlist, interaction requests with atomic reservations & two-sided handover completions, notifications, reporting, and admin moderation/analytics/append-only audit logs.
- Added unit and integration test suite under `backend/tests/`.
- Added `src/api/client.ts`, Vite `/api` and `/uploads` proxy, and wired `src/App.tsx`, `ProfileView.tsx`, `PostListingView.tsx`, and `AdminDashboardView.tsx` to `/api/v1`.
- Added `/docs/MEMORY.md`, `backend/src/integrations/notificationDelivery.ts`, `backend/src/jobs/tokenCleanup.job.ts`, `completionsByCategory` in admin overview, seeded OTP `'123456'` for `user-vikram`, and audit-log immutability tests.
- Migrated backend persistence from SQLite (`node:sqlite`) to MongoDB + Mongoose (`backend/src/models/mongoose.ts`), using `MONGODB_URI`, atomic `findOneAndUpdate` reservation/completion preconditions, and Mongoose append-only `AuditLog` hooks (`DEC-007`).

# Architecture Decision Log

## DEC-001

- **Decision:** Use Node.js v24 + Express + TypeScript with built-in SQLite (`node:sqlite` `DatabaseSync`) as the backend stack and database.
- **Why:** PRD leaves stack OPEN (Q-14); `express` and `tsx` are already in `package.json`. Built-in `node:sqlite` requires zero external DB server or native C++ compilation on Windows, supports relational foreign keys, unique constraints, and `BEGIN IMMEDIATE` ACID transactions needed for reservation concurrency (`FR-STATE-03`, `FR-EXCH-05`) and idempotent completion (`FR-STATE-05`).
- **Alternatives considered:** MongoDB 8.3 (`mongod.exe`), PostgreSQL.
- **Impact:** Zero-setup local & test execution; repository layer keeps SQL isolated so migrating to PostgreSQL later only affects repositories and `config/database.ts`.
- **Date:** 2026-12-04

## DEC-002

- **Decision:** Implement password + HMAC-SHA256 JWT Bearer authentication alongside single-use OTP verification and a dev-only demo persona switcher (`POST /api/v1/auth/demo-switch` disabled in production).
- **Why:** PRD `FR-AUTH-04/05` requires secure session authentication and credential recovery, whereas the AI Studio frontend relies on passwordless demo persona switching and OTP `"123456"`. Supporting real auth plus a strictly dev-gated demo switch satisfies both production security and frontend usability.
- **Alternatives considered:** Passwordless OTP-only auth; strict password-only auth without demo switch.
- **Impact:** Production deployments disallow passwordless persona switching; development/demo mode preserves instant persona testing. In non-production (`NODE_ENV !== 'production'`), seeded accounts use a documented demo password and dev OTPs are returned/logged for testing without external SMTP.
- **Date:** 2026-12-04

## DEC-003

- **Decision:** Store uploaded listing images on local disk (`backend/uploads/`) with magic-byte + MIME + 3 MB size validation, while continuing to support frontend preset asset paths (`/src/assets/images/...`) and `svg:*` keys.
- **Why:** Frontend uses static preset paths, `svg:breadboard`, and base64 `FileReader` uploads. Accepting `multipart/form-data` and base64 image payloads at `POST /api/v1/uploads/images` (returning `/uploads/<uuid>.<ext>`) prevents storing large base64 blobs in SQLite rows and validates file headers server-side (`FR-LIST-04`, `NFR-SEC-05`).
- **Alternatives considered:** Storing base64 data URIs directly in SQLite; requiring S3 credentials for MVP.
- **Impact:** Storage adapter (`utils/fileStorage.ts`) can later swap to S3-compatible storage without changing listing APIs.
- **Date:** 2026-12-04

## DEC-004

- **Decision:** Use explicit layered architecture (`Routes → Controllers → Services → Repositories`) with SQLite `BEGIN IMMEDIATE` transaction helpers in `config/database.ts`.
- **Why:** Separates HTTP transport, business state machines, and SQL persistence cleanly while guaranteeing serialized writes during request acceptance and handover completion.
- **Alternatives considered:** Active-record ORM or controller-direct DB queries.
- **Impact:** Services are unit-testable and enforce all business rules regardless of caller.
- **Date:** 2026-12-04

## DEC-005

- **Decision:** Use centralized offset/limit pagination (`page`, `limit`, default `limit=20`, max `100`) on list endpoints while returning `{ success: true, data: ... }` envelopes, and keep `/api/v1/listings` compatible with frontend filters.
- **Why:** Supports scalable feeds and admin logs while keeping frontend rendering straightforward.
- **Alternatives considered:** Cursor pagination; unpaginated arrays.
- **Impact:** List endpoints accept optional `page` and `limit` query parameters and include `meta: { total, page, limit }`.
- **Date:** 2026-12-04

## DEC-006

- **Decision:** Implement soft deletion (`status = 'Removed'`) for listings and append-only protection for `audit_logs` via SQLite triggers / repository omission of update/delete methods.
- **Why:** PRD `FR-LIST-07`, `FR-SEC-06`, and §18 require retaining audit/history and preventing modification of audit logs by ordinary users.
- **Alternatives considered:** Hard `DELETE` on listings.
- **Impact:** Removed listings are excluded from public discovery and saved active counts while preserving foreign-key history in `requests`, `reports`, and `audit_logs`.
- **Date:** 2026-12-04

## DEC-007

- **Decision:** Migrate database layer from SQLite (`node:sqlite`) to MongoDB + Mongoose (`backend/src/models/mongoose.ts`).
- **Why:** Explicit user requirement to use MongoDB (and deploy as a MERN stack with MongoDB Atlas / local `mongod`).
- **Alternatives considered:** Keeping embedded SQLite (not persistent across ephemeral Render container restarts).
- **Impact:** `MONGODB_URI` is required in production (`NODE_ENV=production`); repositories use async Mongoose queries, unique indexes, and atomic single-document `findOneAndUpdate` preconditions so concurrency guarantees hold on both standalone MongoDB and replica sets; `AuditLog` schema enforces append-only via Mongoose pre-hooks. Supersedes `DEC-001` database selection.
- **Date:** 2026-12-04

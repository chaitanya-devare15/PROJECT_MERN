# System Architecture

No pre-existing architecture diagram was present in the repository; this architecture is derived from the PRD v1.0, `package.json`, and the React frontend.

## High-Level Components

- **Frontend:** React 19 + TypeScript + Vite SPA (`src/`). Communicates with backend over REST JSON (`/api/v1/*`) using `fetch` with Bearer JWT authentication.
- **Backend API Server:** Node.js v24 + Express 4 + TypeScript (`backend/src/`). Serves `/api/v1/*` APIs and static uploaded images under `/uploads/*`.
- **Database:** MongoDB via Mongoose (`backend/src/models/mongoose.ts`), enforcing unique indexes, schema enums, and atomic `findOneAndUpdate` preconditions for conflict-free reservations and completions.
- **File Storage:** Local disk storage (`backend/uploads/`) for uploaded listing images, abstracted behind an image storage utility (`utils/fileStorage.ts`).
- **Authentication:** `scrypt` salted password hashing + HMAC-SHA256 signed JWTs + single-use SHA-256 hashed OTP & recovery tokens.
- **Caching / Queues:** None required for MVP target (100 concurrent active sessions). Notification writes are isolated with error-safe fallback so core transactions never roll back on notification failure (`FR-NOTIF-03`).
- **Deployment:** Single Node.js process (or behind reverse proxy/TLS) serving the API and static built Vite bundle (`dist/`) + `/uploads`.

## Request Flow

```text
React Frontend (src/)
   ↓ HTTP/JSON (Bearer JWT)
Express App (CORS, Security Headers, JSON Parser, Request Logger, Rate Limiter)
   ↓
Route (/api/v1/*)
   ↓
Middleware (authMiddleware, roleMiddleware, verifiedMiddleware, validate)
   ↓
Controller (HTTP req/res mapping, status codes)
   ↓
Service (Business rules, state transitions, ACID transactions, notifications, audit)
   ↓
Repository (Mongoose queries & atomic preconditions)
   ↓
MongoDB Database (`MONGODB_URI`)
```

## Module Boundaries

- `auth`: Registration, login, logout, OTP verification, password recovery, dev demo-switch.
- `users`: Current user profile, privacy controls, public profile projection.
- `colleges`: Supported campuses & expansion requests.
- `categories`: Approved categories & admin management.
- `listings`: CRUD, type-specific rules, draft/publish/remove, campus-scoped search/filter/sort.
- `uploads`: Magic-byte validated image upload & serving.
- `saved`: Wishlist/bookmark toggle and listing.
- `requests`: Interest/exchange/donation requests, accept/reject/cancel, two-sided handover confirmation, canonical `completions`.
- `notifications`: In-app notification listing & read-state updates.
- `reports`: Student safety report submission & user report status view.
- `admin`: Overview KPIs, moderation queue, report resolution, user suspend/reinstate, category management, policy toggle, audit log viewer.

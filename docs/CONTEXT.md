# ReLoop — Project Context

- **Project name:** ReLoop
- **Project purpose:** Campus-based sustainable peer-to-peer marketplace where verified college students buy, sell, exchange, or donate pre-owned and reusable items within their campus community.
- **Target users:** Verified college students (acting as Buyers, Sellers, Donors, Exchangers) and Campus Administrators / Moderators.
- **Core modules:**
  1. Authentication & Affiliation Verification (`auth`)
  2. Student Profile & Privacy Controls (`users`)
  3. Campus Institutions & Approved Categories (`colleges`, `categories`)
  4. Listing Management & Image Uploads (`listings`, `uploads`)
  5. Discovery, Search, Sort & Filters (`listings`)
  6. Interaction Requests, Reservation & Two-Sided Handover Completion (`requests`, `completions`)
  7. In-App Notifications (`notifications`)
  8. Reporting & Trust Safety (`reports`)
  9. Admin Moderation, Analytics & Append-Only Audit Log (`admin`, `audit`)
  10. Wishlist / Saved Items (`saved`)
- **Technology stack:**
  - Frontend: React 19, TypeScript, Vite, Tailwind CSS
  - Backend: Node.js v24, Express 4, TypeScript (`tsx`)
  - Database: SQLite (`node:sqlite` `DatabaseSync` with WAL mode & ACID transactions)
  - File Storage: Local disk (`/backend/uploads`) with magic-byte & size validation
- **Backend architecture:** Modular layered architecture (`Routes → Middlewares/Validators → Controllers → Services → Repositories → SQLite`).
- **Database:** Relational SQLite schema enforcing foreign keys, unique constraints, and transactional state transitions.
- **Authentication strategy:** Email + password with `scrypt` password hashing, HMAC-SHA256 JWT Bearer tokens (plus `httpOnly` cookie option), OTP verification flow, and dev-only demo persona switcher gated behind `NODE_ENV !== 'production'`.
- **Authorization strategy:** Server-side RBAC (`student`, `admin`), verification-status gating (`Pending`, `Verified`, `Suspended`), campus-scope isolation, and strict resource ownership checks.
- **Important integrations:** Local/dev OTP & password-reset token emitter (pluggable adapter for future SMTP/SMS), local disk image storage, structured operational/audit logging.
- **Current implementation status:** Production-oriented backend (`backend/src/`) and React frontend integration (`src/api/client.ts`) implemented and verified with unit/integration tests and TypeScript/Vite builds.
- **Current development phase:** Phase 1 — MVP Backend Implementation & Frontend API Integration.
- **Important constraints:**
  - No payment processing, escrow, shipping, commissions, or delivery logistics in MVP (PRD §4.3, §8.2).
  - No unverified CO2/landfill/water savings claims (PRD `FR-ANALYTICS-03`).
  - No real-time chat; structured listing-linked interaction requests only (PRD §8.2, `FR-COMM-01..03`).
  - Pilot institution: NIT Trichy (`@nitt.edu`), with multi-college isolation supported in schema (`NFR-SCALE-02`).

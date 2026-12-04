# Backend Requirements (Derived from PRD v1.0)

Status values: `Pending` | `In Progress` | `Done`

## Authentication & Student Verification (`FR-AUTH`)

- **REQ-001** (`FR-AUTH-01`, `FR-AUTH-06`) — Priority: P0 (High)
  - Description: Guests register with unique normalized email, name, password, college, department, and hostel; duplicate emails are rejected without creating a second account.
  - Source: PRD §9.1 `FR-AUTH-01`, `FR-AUTH-06`; Frontend `ProfileView.tsx`.
  - Backend impact: `POST /api/v1/auth/register`, `users` unique email index, password hashing.
  - Status: Done

- **REQ-002** (`FR-AUTH-02`) — Priority: P0 (High)
  - Description: Supported institutions are served from backend configuration; unsupported college requests are logged separately without marking any account verified.
  - Source: PRD §9.1 `FR-AUTH-02`; Frontend `SUPPORTED_COLLEGES`.
  - Backend impact: `GET /api/v1/colleges`, `POST /api/v1/colleges/requests`.
  - Status: Done

- **REQ-003** (`FR-AUTH-03`) — Priority: P0 (High)
  - Description: Pending students verify college affiliation using single-use time-limited OTP; invalid/expired/reused OTPs are rejected.
  - Source: PRD §9.1 `FR-AUTH-03`; Frontend `handleVerifyAccount`.
  - Backend impact: `POST /api/v1/auth/verify`, `POST /api/v1/auth/resend-otp`, `verification_tokens` table.
  - Status: Done

- **REQ-004** (`FR-AUTH-04`, `FR-AUTH-05`) — Priority: P0 (High)
  - Description: Students and admins authenticate securely (`login`), end sessions (`logout` / token revocation), and recover passwords via single-use time-limited recovery tokens. Suspended users are blocked from protected actions.
  - Source: PRD §9.1 `FR-AUTH-04`, `FR-AUTH-05`.
  - Backend impact: `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password`, `revoked_tokens` table.
  - Status: Done

## Student Profile & Privacy (`FR-USER`)

- **REQ-005** (`FR-USER-01`..`05`) — Priority: P0 (High)
  - Description: Authenticated user can read own profile, update allowed fields (`name`, `department`, `hostel`, `privacy`) without self-modifying `college`, `role`, or `verificationStatus`. Public responses filter fields per `privacy` flags and never expose email/phone by default.
  - Source: PRD §9.2; Frontend `ProfileView.tsx`, `ListingDetailsView.tsx`.
  - Backend impact: `GET /api/v1/users/me`, `PATCH /api/v1/users/me`, privacy serializer.
  - Status: Done

## Discovery, Categories & Search (`FR-DISC`, `FR-CAT`, `FR-SEARCH`, `FR-WISH`)

- **REQ-006** (`FR-DISC-01`..`04`, `FR-SEARCH-01`..`06`) — Priority: P0 (High)
  - Description: Campus-scoped listing feed filtered by status (`Active`, or including `Reserved`/`Completed`), category, listing type (`Sale`/`Exchange`/`Donation`), condition, keyword query, sale-only price range (`minPrice`/`maxPrice`), saved filter, and deterministic sorting (`latest`, `price-asc`, `price-desc`).
  - Source: PRD §9.3, §9.9; Frontend `ExploreView.tsx`.
  - Backend impact: `GET /api/v1/listings`, `GET /api/v1/listings/:id`, `GET /api/v1/categories`.
  - Status: Done

- **REQ-007** (`FR-WISH-01`, `FR-WISH-02`) — Priority: P1 (Medium)
  - Description: Verified students can idempotently save/unsave listings and list their saved items.
  - Source: PRD §9.12; Frontend `handleToggleSave`.
  - Backend impact: `GET /api/v1/saved`, `POST /api/v1/saved/:listingId`, `DELETE /api/v1/saved/:listingId`.
  - Status: Done

## Listing Management & Image Upload (`FR-LIST`, `FR-CAT-01`)

- **REQ-008** (`FR-LIST-01`..`08`, `FR-CAT-01`) — Priority: P0 (High)
  - Description: Verified students (non-admin) can create, edit, draft-publish, and soft-remove their own listings. Type-specific rules enforced: `Sale` requires positive `priceInr`, `Exchange` requires `exchangeFor`, `Donation` forbids price (`priceInr` cleared/null). Publication sets `Pending Moderation` if pre-moderation policy is active, else `Active`. Removing a listing cancels open requests and notifies affected proposers.
  - Source: PRD §9.5, §10; Frontend `PostListingView.tsx`, `App.tsx`.
  - Backend impact: `POST /api/v1/listings`, `PATCH /api/v1/listings/:id`, `POST /api/v1/listings/:id/publish`, `DELETE /api/v1/listings/:id`.
  - Status: Done

- **REQ-009** (`FR-LIST-04`, `NFR-SEC-05`) — Priority: P0 (High)
  - Description: Secure image upload accepting JPG/PNG/WebP up to 3 MB, verifying magic bytes, storing safely on disk, and serving statically.
  - Source: PRD §9.5 `FR-LIST-04`, §12 `NFR-SEC-05`; Frontend `PostListingView.tsx`.
  - Backend impact: `POST /api/v1/uploads/images`, `/uploads/*` static route.
  - Status: Done

## Requests, Reservations & Completions (`FR-BUY`, `FR-EXCH`, `FR-DON`, `FR-STATE`, `FR-COMM`)

- **REQ-010** (`FR-BUY-01`..`04`, `FR-EXCH-01`..`05`, `FR-DON-01`..`04`, `FR-STATE-01`..`05`, `FR-COMM-01`..`03`) — Priority: P0 (High)
  - Description: Verified non-owner students submit one active interaction request per listing (`Requested`). Listing owner can `accept` (atomically transitioning listing to `Reserved` and rejecting competing `Requested` items) or `reject`. Either participant can `cancel` (releasing `Reserved` listing back to `Active` if accepted). Both owner and proposer confirm handover (`confirm`); when both confirm, request & listing move to `Completed`, one idempotent `CompletionRecord` is created, and both users' `swapsCount` increments.
  - Source: PRD §9.6–9.8, §9.11, §9.13; Frontend `App.tsx`, `ActivityView.tsx`.
  - Backend impact: `GET /api/v1/requests`, `POST /api/v1/listings/:id/requests`, `POST /api/v1/requests/:id/accept|reject|cancel|confirm`.
  - Status: Done

## Notifications & Trust/Reporting (`FR-NOTIF`, `FR-TRUST`)

- **REQ-011** (`FR-NOTIF-01`..`03`) — Priority: P0/P1 (High)
  - Description: Key domain events generate in-app notifications safely (notification failure never rolls back source transaction). Recipients view and mark individual or all notifications read.
  - Source: PRD §9.14; Frontend `ActivityView.tsx`.
  - Backend impact: `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read`, `POST /api/v1/notifications/read-all`.
  - Status: Done

- **REQ-012** (`FR-TRUST-01`..`04`) — Priority: P0 (High)
  - Description: Verified students submit listing/user reports with required reason; duplicate identical reports are blocked and reporting is rate-limited. Users can view their own submitted reports' policy-approved status.
  - Source: PRD §9.15; Frontend `ListingDetailsView.tsx`, `ActivityView.tsx`.
  - Backend impact: `POST /api/v1/reports`, `GET /api/v1/reports/mine`.
  - Status: Done

## Admin Console, Analytics & Audit Log (`FR-ADM`, `FR-ANALYTICS`, §18)

- **REQ-013** (`FR-ADM-01`..`08`, `FR-ANALYTICS-01`..`03`, §18) — Priority: P0 (High)
  - Description: Admin-only endpoints for operational overview & MSRRT/type analytics (without unverified CO2 claims), moderation policy toggle (pre vs post), listing approval/rejection/removal, report resolution/dismissal (immutable once finalized), student verification/suspension/reinstatement with masked email by default, category CRUD/toggle, and append-only audit logs.
  - Source: PRD §9.16, §9.17, §18; Frontend `AdminDashboardView.tsx`.
  - Backend impact: `/api/v1/admin/*` routes, `audit_logs` append-only table.
  - Status: Done

## Engineering & Dev-Compatibility Assumptions

- **REQ-014** (`ASSUMPTION`) — Priority: Medium
  - Description: To support the frontend's existing "Active session switcher" in local development/demo environments, expose `POST /api/v1/auth/demo-switch` strictly disabled when `NODE_ENV === 'production'`.
  - Source: Frontend `ProfileView.tsx` + user decision.
  - Backend impact: Dev-only route gated by environment flag.
  - Status: Done

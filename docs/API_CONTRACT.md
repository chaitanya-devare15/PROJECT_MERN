# API Contract (`/api/v1`)

Base URL: `/api/v1`  
Success envelope:
```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```
Error envelope: see [ERROR_HANDLING.md](file:///c:/Users/Student/Downloads/Chaitanya%20Devare/untitled/docs/ERROR_HANDLING.md).

---

## Health

- `GET /api/v1/health` — Auth: Public — Returns `{ status: "ok", db: "ok", timestamp }`.

---

## Auth (`/api/v1/auth`)

- `POST /api/v1/auth/register` — Auth: Public
  - Request: `{ name, email, password, college, department, hostel }`
  - Response `201`: `{ token, user, verificationHint? }` (`verificationStatus: "Pending"`; `verificationHint` only in non-production)
  - Errors: `400 VALIDATION_ERROR`, `409 DUPLICATE_EMAIL`, `422 UNSUPPORTED_COLLEGE`

- `POST /api/v1/auth/login` — Auth: Public
  - Request: `{ email, password }`
  - Response `200`: `{ token, user }`
  - Errors: `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS`

- `POST /api/v1/auth/logout` — Auth: Authenticated
  - Response `200`: `{ loggedOut: true }` (revokes JWT `jti` until expiry)

- `POST /api/v1/auth/verify` — Auth: Authenticated (`Pending` student)
  - Request: `{ otp }`
  - Response `200`: `{ user }` (`verificationStatus: "Verified"`)
  - Errors: `400 INVALID_OTP`, `409 ALREADY_VERIFIED`, `429 RATE_LIMITED`

- `POST /api/v1/auth/resend-otp` — Auth: Authenticated (`Pending` student)
  - Response `200`: `{ sent: true, expiresInSeconds, verificationHint? }`

- `POST /api/v1/auth/forgot-password` — Auth: Public
  - Request: `{ email }`
  - Response `200`: `{ message, resetHint? }` (always `200` to prevent email enumeration; `resetHint` only in non-production)

- `POST /api/v1/auth/reset-password` — Auth: Public
  - Request: `{ email, token, newPassword }`
  - Response `200`: `{ reset: true }`
  - Errors: `400 INVALID_RESET_TOKEN`

- `POST /api/v1/auth/demo-switch` — Auth: Public (ONLY when `NODE_ENV !== 'production'`; `404` in production)
  - Request: `{ accountId }` (`null` or user ID)
  - Response `200`: `{ token, user }` (or `{ token: null, user: null }` for Guest)

---

## Colleges & Categories

- `GET /api/v1/colleges` — Auth: Public — Response `200`: `{ colleges: [{ id, name, emailDomain, active }] }`
- `POST /api/v1/colleges/requests` — Auth: Public — Request: `{ institutionName, email? }` — Response `201`: `{ id, institutionName, status: "Pending" }`
- `GET /api/v1/categories` — Auth: Public — Query: `?includeInactive=false` — Response `200`: `{ categories: CategoryItem[] }`

---

## Users (`/api/v1/users`)

- `GET /api/v1/users/me` — Auth: Authenticated — Response `200`: `{ user: AccountProfile }`
- `PATCH /api/v1/users/me` — Auth: Authenticated (non-Suspended)
  - Request: `{ name?, department?, hostel?, privacy?: { showDepartment, showHostel, allowHandoverContact } }`
  - Response `200`: `{ user: AccountProfile }`

---

## Uploads (`/api/v1/uploads`)

- `POST /api/v1/uploads/images` — Auth: Verified Student
  - Request: `multipart/form-data` (`file`) OR JSON `{ dataUrl, filename? }` (JPG/PNG/WebP, max 3 MB)
  - Response `201`: `{ url: "/uploads/<id>.<ext>", mimeType, sizeBytes }`
  - Errors: `400 INVALID_IMAGE`, `413 PAYLOAD_TOO_LARGE`

---

## Listings (`/api/v1/listings`)

- `GET /api/v1/listings` — Auth: Optional (Guest preview scopes to default pilot campus `NIT Trichy`; authenticated users scope to `user.college`)
  - Query: `q`, `category`, `type` (`Sale|Exchange|Donation`), `condition`, `availability` (`active|all`), `minPrice`, `maxPrice`, `sort` (`latest|price-asc|price-desc`), `savedOnly` (`true|false`), `mine` (`true|false`), `page`, `limit`
  - Response `200`: `{ listings: ListingWithOwner[], policy: { preModerationEnabled }, meta: { total, page, limit } }`
- `GET /api/v1/listings/:id` — Auth: Optional
  - Response `200`: `{ listing, owner: PublicOwnerSummary, existingRequest?, alreadyReportedByMe }`
  - Errors: `404 NOT_FOUND` (Draft/Pending/Rejected/Removed hidden from non-owners/non-admins)
- `POST /api/v1/listings` — Auth: Verified Student (`role === 'student'`)
  - Request: `{ title, category, type, condition, priceInr?, exchangeFor?, handoverSpot, notes?, imageUrl?, asDraft? }`
  - Response `201`: `{ listing }`
- `PATCH /api/v1/listings/:id` — Auth: Verified Student (Owner only)
  - Request: Partial listing fields (`expectedUpdatedAt?` for optimistic concurrency check)
  - Response `200`: `{ listing }`
  - Errors: `403 FORBIDDEN`, `409 STATE_CONFLICT`
- `POST /api/v1/listings/:id/publish` — Auth: Verified Student (Owner only; `Draft` → `Active` or `Pending Moderation`)
  - Response `200`: `{ listing }`
- `DELETE /api/v1/listings/:id` — Auth: Verified Student (Owner only; soft delete → `Removed`, cancels open requests)
  - Response `200`: `{ listing }`

---

## Saved / Wishlist (`/api/v1/saved`)

- `GET /api/v1/saved` — Auth: Verified/Authenticated Student — Response `200`: `{ savedIds: string[], listings: ListingWithOwner[] }`
- `POST /api/v1/saved/:listingId` — Auth: Verified Student — Response `200`: `{ saved: true, savedIds }` (idempotent)
- `DELETE /api/v1/saved/:listingId` — Auth: Verified Student — Response `200`: `{ saved: false, savedIds }` (idempotent)

---

## Interaction Requests & Handover (`/api/v1/requests`)

- `GET /api/v1/requests` — Auth: Authenticated (returns requests where user is `ownerId` or `proposerId`, with peer public profile)
  - Response `200`: `{ requests: InteractionRequestWithPeer[] }`
- `POST /api/v1/listings/:listingId/requests` — Auth: Verified Student (non-owner, `Active` listing)
  - Request: `{ offeredItem, message, proposedTime, handoverSpot }`
  - Response `201`: `{ request }`
  - Errors: `409 DUPLICATE_REQUEST`, `409 LISTING_UNAVAILABLE`
- `POST /api/v1/requests/:id/accept` — Auth: Verified Student (Owner only)
  - Response `200`: `{ request, listing }` (listing transitions to `Reserved`, competing `Requested` entries become `Rejected`)
  - Errors: `409 CONFLICT`
- `POST /api/v1/requests/:id/reject` — Auth: Verified Student (Owner only)
  - Response `200`: `{ request }`
- `POST /api/v1/requests/:id/cancel` — Auth: Verified Student (Owner or Proposer)
  - Response `200`: `{ request, listing }` (if `Accepted`, releases listing back to `Active`)
- `POST /api/v1/requests/:id/confirm` — Auth: Verified Student (Owner or Proposer on `Accepted`)
  - Response `200`: `{ request, listing, completed: boolean, completionRecord? }`

---

## Notifications (`/api/v1/notifications`)

- `GET /api/v1/notifications` — Auth: Authenticated (own notifications only) — Response `200`: `{ notifications, unreadCount }`
- `PATCH /api/v1/notifications/:id/read` — Auth: Authenticated (recipient only) — Response `200`: `{ notification }`
- `POST /api/v1/notifications/read-all` — Auth: Authenticated — Response `200`: `{ updatedCount }`

---

## Reports (`/api/v1/reports`)

- `POST /api/v1/reports` — Auth: Verified Student
  - Request: `{ listingId, reason, details? }`
  - Response `201`: `{ report }`
  - Errors: `409 DUPLICATE_REPORT`, `429 RATE_LIMITED`
- `GET /api/v1/reports/mine` — Auth: Authenticated — Response `200`: `{ reports }`

---

## Admin Console (`/api/v1/admin/*`, Auth: `role === 'admin'` only)

- `GET /api/v1/admin/overview` — Response `200`: `{ metrics: { totalStudents, verifiedStudents, verifiedRatePct, activeListings, pendingModerationListings, openReports, totalReports, msrrtTotal, completionsByType, completionsByCategory }, preModerationEnabled, completions }`
- `PATCH /api/v1/admin/policy` — Request: `{ preModerationEnabled }` — Response `200`: `{ preModerationEnabled }`
- `GET /api/v1/admin/listings` — Query: `?status=` — Response `200`: `{ listings }`
- `POST /api/v1/admin/listings/:id/moderate` — Request: `{ decision: "Active"|"Rejected"|"Removed", reason }` — Response `200`: `{ listing }`
- `GET /api/v1/admin/reports` — Response `200`: `{ reports }`
- `POST /api/v1/admin/reports/:id/resolve` — Request: `{ status: "Resolved"|"Dismissed", note }` — Response `200`: `{ report }` (`409` if already finalized)
- `GET /api/v1/admin/users` — Query: `?q=&revealEmail=false` — Response `200`: `{ users }` (emails masked unless `revealEmail=true` + audited)
- `POST /api/v1/admin/users/:id/status` — Request: `{ status: "Verified"|"Suspended", reason }` — Response `200`: `{ user }`
- `POST /api/v1/admin/categories` — Request: `{ name }` — Response `201`: `{ category }`
- `PATCH /api/v1/admin/categories/:id/toggle` — Response `200`: `{ category }`
- `GET /api/v1/admin/audit-logs` — Query: `?page=&limit=` — Response `200`: `{ auditLogs, meta }`

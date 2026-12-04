# Business Rules

## Authentication & Verification

- **BR-001:** Normalized email (`trim().toLowerCase()`) must be unique across all user accounts (`FR-AUTH-06`).
- **BR-002:** Newly registered accounts start with `role = 'student'` and `verificationStatus = 'Pending'`. Registration against an unsupported college must not create a verified account; it logs a college support request instead (`FR-AUTH-02`).
- **BR-003:** Only a valid, unexpired, unused OTP upgrades a `Pending` account to `Verified`. Admin cannot self-register via public registration (`FR-AUTH-01`, `FR-AUTH-03`, `FR-ADM-01`).
- **BR-004:** `Suspended` users are blocked from all protected write actions (posting, editing, requesting, saving, reporting) and authenticated read endpoints return suspension state/guidance (`FR-AUTH-04`, `FR-AUTH-06`).
- **BR-005:** Students cannot self-edit `college`, `role`, `verificationStatus`, or `swapsCount` via profile updates (`FR-USER-01`).

## Listings & Categories

- **BR-006:** Only `Verified` users with `role === 'student'` can create listings via standard student flow (admins moderate rather than masquerading, or verified students post; `PostListingView.tsx` enforces `verificationStatus === 'Verified' && role !== 'admin'`).
- **BR-007:** Every listing must reference an `active` approved category on creation/publication (`FR-CAT-01`). Deactivating a category does not break historical listings (`FR-CAT-03`).
- **BR-008:** Listing type rules (`FR-LIST-02`, `FR-LIST-03`, `FR-EXCH-01`, `FR-DON-01`):
  - `Sale`: `priceInr` must be a positive integer (`>= 1`). Zero-price sale is rejected; free items must use `Donation`.
  - `Exchange`: `exchangeFor` is mandatory; `priceInr` is null.
  - `Donation`: `priceInr` is always null (free, ₹0). Any supplied price is rejected/cleared with explicit message.
- **BR-009:** Publication policy (`FR-LIST-05`): Publishing moves a listing to `Pending Moderation` when `preModerationEnabled` is true, or `Active` when false. Saving as draft sets `Draft`.
- **BR-010:** Campus isolation (`FR-DISC-01`, `NFR-SCALE-02`): Public discovery for a verified student only returns listings matching their `college` (`campusScope`), and never exposes `Draft`, `Pending Moderation`, `Rejected`, or `Removed` listings to non-owners.
- **BR-011:** Ownership & state machine (`FR-LIST-06`, `FR-LIST-07`, `FR-STATE-01`):
  - Only the listing owner can edit or remove their listing.
  - `Completed` and `Removed` listings cannot be edited or reactivated by students.
  - Removing a listing sets `status = 'Removed'`, cancels all open (`Requested` / `Accepted`) requests on that listing, and notifies affected proposers.

## Interaction Requests, Reservations & Completions

- **BR-012:** Only `Verified` students who are NOT the listing owner can submit a request on an `Active` listing (`FR-BUY-02`, `FR-EXCH-02`, `FR-DON-02`).
- **BR-013:** Duplicate active requests (`Requested` or `Accepted`) by the same proposer for the same listing are rejected with `409 Conflict` (`FR-BUY-02`).
- **BR-014:** Only the listing owner can accept or reject a `Requested` interaction (`FR-BUY-03`, `FR-EXCH-03`, `FR-DON-03`).
- **BR-015:** Acceptance is atomic (`BEGIN IMMEDIATE`): listing must still be `Active`; accepting one request transitions the listing to `Reserved`, transitions the accepted request to `Accepted`, and transitions all other `Requested` entries on that listing to `Rejected` (`FR-STATE-03`, `FR-EXCH-05`).
- **BR-016:** Cancellation (`FR-STATE-04`): Either `owner` or `proposer` may cancel a `Requested` or `Accepted` request. If cancelling an `Accepted` request, the listing is safely released from `Reserved` back to `Active` and the counterparty is notified.
- **BR-017:** Two-sided completion (`FR-BUY-04`, `FR-EXCH-04`, `FR-DON-04`, `FR-STATE-05`):
  - Only `owner` or `proposer` can confirm an `Accepted` request.
  - Each participant confirms once; repeating confirmation by the same party is idempotent.
  - Only when BOTH `ownerConfirmed` and `proposerConfirmed` become true does the request and listing become `Completed`, a single canonical `CompletionRecord` (`UNIQUE(listing_id)`) is inserted, and both participants' `swapsCount` increments by 1.

## Moderation, Reporting & Audit

- **BR-018:** Only `Verified` non-owner students can report a listing; duplicate reports by the same reporter for the same listing are rejected (`FR-TRUST-01`, `FR-TRUST-03`).
- **BR-019:** Only `admin` users can access `/api/v1/admin/*` routes (`FR-ADM-01`).
- **BR-020:** Admin actions (listing moderation, report resolution, user suspend/reinstate, category changes, policy toggle) require a reason and write an immutable `audit_logs` record (`FR-TRUST-04`, `FR-ADM-06`, `FR-ADM-07`, §18).
- **BR-021:** Once a report is `Resolved` or `Dismissed`, it cannot be modified or overwritten (`FR-ADM-06`).
- **BR-022:** Analytics counts (`MSRRT` and type breakdowns) only count valid `CompletionRecord` rows (`excluded = 0`) and never fabricate CO2/environmental savings (`FR-ANALYTICS-01..03`).

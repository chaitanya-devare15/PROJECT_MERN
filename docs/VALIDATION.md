# Validation Rules

All untrusted input (`body`, `query`, `params`) is validated server-side before controller/service execution.

## Auth & Users
- `name`: required string, trimmed, 2–80 chars.
- `email`: required valid email format, normalized lowercase, max 120 chars.
- `password`: required string, 8–128 chars (when registering or resetting password).
- `college`: required string; must match active supported college (or trigger college request endpoint).
- `department`: required string, 2–80 chars.
- `hostel`: required string, 2–80 chars.
- `otp`: required 6-digit string.
- `privacy`: `{ showDepartment: boolean, showHostel: boolean, allowHandoverContact: boolean }`.

## Listings
- `title`: required string, trimmed, 3–140 chars.
- `category`: required string, must match an `active` row in `categories` on create/publish.
- `type`: enum `'Sale' | 'Exchange' | 'Donation'`.
- `condition`: enum `'Like New' | 'Good · Clean' | 'Well Used'`.
- `priceInr`:
  - `Sale`: required finite integer `>= 1` and `<= 500000`.
  - `Exchange`: must not be set (ignored/null).
  - `Donation`: must not be positive; if provided, rejected with `400 VALIDATION_ERROR` explaining donations are free (`₹0`).
- `exchangeFor`: required non-empty (2–300 chars) for `Exchange`; optional (max 300 chars) for `Sale`/`Donation`.
- `handoverSpot`: required string, 2–120 chars.
- `notes`: optional string, max 1000 chars.
- `imageUrl`: validated relative preset (`/src/assets/...`), `svg:...`, or `/uploads/...` path (or uploaded via `/uploads/images`); raw arbitrary external `javascript:`/`data:` URLs rejected on listing save.

## Listing Search Query
- `q`: optional string, max 100 chars.
- `type`: `'All' | 'Sale' | 'Exchange' | 'Donation'`.
- `condition`: `'All' | 'Like New' | 'Good · Clean' | 'Well Used'`.
- `availability`: `'active' | 'all'`.
- `minPrice`, `maxPrice`: optional non-negative numbers; cross-field rule `minPrice <= maxPrice`.
- `sort`: `'latest' | 'price-asc' | 'price-desc'`.
- `page`: integer `>= 1` (default 1); `limit`: integer `1..100` (default 50).

## Requests, Reports & Admin
- `offeredItem`: required string, 2–200 chars.
- `message`: optional/defaulted string, max 500 chars.
- `proposedTime`: required string, 2–80 chars.
- `handoverSpot`: required string, 2–120 chars.
- `report.reason`: required string, 3–120 chars; `report.details`: optional string, max 500 chars.
- `admin` moderation/resolution/user-status `reason`/`note`: required non-empty string, 3–300 chars.

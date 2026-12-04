# Testing Strategy

Test runner: Node.js built-in `node:test` + `node:assert/strict` executed with `tsx --test` against isolated in-memory or temporary SQLite databases.

## Test Tiers

1. **Unit Tests (`backend/tests/unit/`)**
   - Password hashing & verification (`scrypt` + timingSafeEqual).
   - JWT sign/verify/expiry & OTP hashing.
   - Validation rules (type-specific listing rules: Sale price, Exchange desired item, Donation no-price; price range `min <= max`).
   - Magic-byte image signature verification (JPG, PNG, WebP, rejecting spoofed/corrupt payloads).

2. **Integration / API Tests (`backend/tests/integration/`)**
   - **Auth & Verification:** Registration, duplicate email rejection (`409`), unsupported college handling (`422`), OTP verification (`200`), expired/reused OTP rejection (`400`), login/logout token revocation, password reset single-use, suspended user denial (`403`).
   - **Authorization & Privacy:** Student cannot access `/api/v1/admin/*` (`403`), non-owner cannot edit/delete listing (`403`), owner email never leaked in public listing responses, privacy flags (`showDepartment`, `showHostel`) respected.
   - **Listings & Discovery:** Campus-scope isolation (`NFR-SCALE-02`), draft vs active vs pre-moderation, search/filter/sort, sale-only price range filtering, listing deletion cancelling open requests.
   - **Requests, Concurrency & Idempotent Completion:**
     - Sale, Exchange, and Donation end-to-end flows (`FR-BUY`, `FR-EXCH`, `FR-DON`).
     - Duplicate request prevention (`409`).
     - Concurrent/repeated accept prevention (`FR-STATE-03`, `FR-EXCH-05`): accepting one request reserves listing and rejects competitors; second accept fails `409`.
     - Cancellation of accepted request releases listing back to `Active`.
     - Two-sided confirmation: single confirmation keeps `Accepted`; both confirmations create exactly 1 `CompletionRecord` and increment `swapsCount`; repeated confirmation is idempotent (`FR-STATE-05`).
   - **Reports, Notifications & Admin:** Duplicate report prevention, report resolution immutability (`409`), user suspension & reinstatement, category toggle, audit log immutability (SQLite trigger rejects UPDATE/DELETE).

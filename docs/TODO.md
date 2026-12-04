# Project TODO

- [x] Inspect PRD v1.0 (`ReLoop_Industry_Level_PRD_v1_bc37a2f9.pdf`), AI Studio frontend (`src/`), and runtime environment
- [x] Create `/docs` AI Context System and `/docs/MEMORY.md`
- [x] Backend config, environment validation, logger, and SQLite database schema + seed
- [x] Centralized error handling, security headers, CORS, rate limiter, and request validator
- [x] Auth & affiliation verification module (`register`, `login`, `logout`, `verify`, `resend-otp`, `forgot/reset-password`, dev `demo-switch`)
- [x] Colleges, categories, and user profile/privacy modules
- [x] Image upload module (`/api/v1/uploads/images`, magic-byte + 3 MB check)
- [x] Listings & campus-scoped discovery/search/filter/sort + saved wishlist modules
- [x] Interaction requests, reservation conflict control, two-sided handover completion, and canonical completions
- [x] In-app notifications and reporting modules
- [x] Admin console module (overview/MSRRT/category analytics, moderation, reports, user status, categories, policy, append-only audit logs)
- [x] Verification delivery adapter (`integrations/notificationDelivery.ts`) and expired token cleanup job (`jobs/tokenCleanup.job.ts`)
- [x] Unit & integration tests (`node:test`) covering all P0 flows, concurrency, RBAC, and audit immutability
- [x] Connect React frontend (`src/`) to `/api/v1` APIs with Vite proxy and verify build
- [x] Update `README.md`, `.env.example`, and final `/docs` status
- [!] External SMTP/SMS OTP provider integration — waiting for institutional/vendor credentials (PRD §16 / Q-02)

# Database Schema & Design (SQLite)

Database engine: SQLite (`node:sqlite` `DatabaseSync`), `PRAGMA journal_mode = WAL`, `PRAGMA foreign_keys = ON`.

## Entities & Tables

### 1. `colleges`
- `id` TEXT PK
- `name` TEXT UNIQUE NOT NULL
- `email_domain` TEXT NOT NULL
- `active` INTEGER NOT NULL DEFAULT 1 (boolean 0/1)
- `created_at` TEXT NOT NULL

### 2. `college_requests`
- `id` TEXT PK
- `institution_name` TEXT NOT NULL
- `requester_email` TEXT
- `status` TEXT NOT NULL DEFAULT 'Pending'
- `created_at` TEXT NOT NULL

### 3. `users`
- `id` TEXT PK
- `name` TEXT NOT NULL
- `email` TEXT UNIQUE NOT NULL (normalized lowercase)
- `password_hash` TEXT NOT NULL (`scrypt` salt:hash)
- `college` TEXT NOT NULL
- `department` TEXT NOT NULL
- `hostel` TEXT NOT NULL
- `swaps_count` INTEGER NOT NULL DEFAULT 0
- `role` TEXT NOT NULL CHECK (role IN ('student','admin'))
- `verification_status` TEXT NOT NULL CHECK (verification_status IN ('Pending','Verified','Suspended'))
- `suspension_reason` TEXT
- `avatar_url` TEXT
- `initials` TEXT NOT NULL
- `show_department` INTEGER NOT NULL DEFAULT 1
- `show_hostel` INTEGER NOT NULL DEFAULT 1
- `allow_handover_contact` INTEGER NOT NULL DEFAULT 1
- `created_at` TEXT NOT NULL
- `updated_at` TEXT NOT NULL
- Index: `idx_users_college_role` on `(college, role)`

### 4. `verification_tokens`
- `id` TEXT PK
- `user_id` TEXT NOT NULL FK -> `users(id)` ON DELETE CASCADE
- `purpose` TEXT NOT NULL CHECK (purpose IN ('verify_affiliation','password_reset'))
- `token_hash` TEXT NOT NULL (SHA-256 hex)
- `expires_at` TEXT NOT NULL
- `used_at` TEXT
- `created_at` TEXT NOT NULL
- Index: `idx_vtokens_user_purpose` on `(user_id, purpose)`

### 5. `revoked_tokens`
- `jti` TEXT PK
- `expires_at` TEXT NOT NULL

### 6. `categories`
- `id` TEXT PK
- `name` TEXT UNIQUE NOT NULL
- `active` INTEGER NOT NULL DEFAULT 1
- `created_at` TEXT NOT NULL

### 7. `app_policies`
- `key` TEXT PK
- `value` TEXT NOT NULL
- `updated_at` TEXT NOT NULL
(Stores `pre_moderation_enabled`: `'true'|'false'`)

### 8. `listings`
- `id` TEXT PK
- `code` TEXT UNIQUE NOT NULL (e.g. `#RL-4082`)
- `title` TEXT NOT NULL
- `category` TEXT NOT NULL
- `type` TEXT NOT NULL CHECK (type IN ('Sale','Exchange','Donation'))
- `status` TEXT NOT NULL CHECK (status IN ('Draft','Pending Moderation','Active','Reserved','Completed','Rejected','Removed'))
- `price_inr` INTEGER CHECK (price_inr IS NULL OR price_inr > 0)
- `exchange_for` TEXT NOT NULL
- `condition` TEXT NOT NULL CHECK (condition IN ('Like New','Good · Clean','Well Used'))
- `campus_scope` TEXT NOT NULL
- `notes` TEXT NOT NULL
- `image_url` TEXT NOT NULL
- `image_alt` TEXT NOT NULL
- `owner_id` TEXT NOT NULL FK -> `users(id)`
- `handover_spot` TEXT NOT NULL
- `handover_guidance` TEXT NOT NULL
- `moderation_reason` TEXT
- `created_at_ms` INTEGER NOT NULL
- `updated_at` TEXT NOT NULL
- Indexes:
  - `idx_listings_campus_status` on `(campus_scope, status, created_at_ms DESC)`
  - `idx_listings_owner` on `(owner_id, status)`

### 9. `saved_listings` (Wishlist)
- `user_id` TEXT NOT NULL FK -> `users(id)` ON DELETE CASCADE
- `listing_id` TEXT NOT NULL FK -> `listings(id)` ON DELETE CASCADE
- `created_at` TEXT NOT NULL
- PRIMARY KEY `(user_id, listing_id)`

### 10. `interaction_requests`
- `id` TEXT PK
- `listing_id` TEXT NOT NULL FK -> `listings(id)`
- `listing_code` TEXT NOT NULL
- `listing_title` TEXT NOT NULL
- `listing_type` TEXT NOT NULL CHECK (listing_type IN ('Sale','Exchange','Donation'))
- `listing_image` TEXT NOT NULL
- `owner_id` TEXT NOT NULL FK -> `users(id)`
- `proposer_id` TEXT NOT NULL FK -> `users(id)`
- `offered_item` TEXT NOT NULL
- `message` TEXT NOT NULL
- `proposed_time` TEXT NOT NULL
- `handover_spot` TEXT NOT NULL
- `status` TEXT NOT NULL CHECK (status IN ('Requested','Accepted','Rejected','Cancelled','Completed'))
- `owner_confirmed` INTEGER NOT NULL DEFAULT 0
- `proposer_confirmed` INTEGER NOT NULL DEFAULT 0
- `created_at` TEXT NOT NULL
- `updated_at` TEXT NOT NULL
- Indexes:
  - `idx_requests_listing_status` on `(listing_id, status)`
  - `idx_requests_participants` on `(owner_id, proposer_id)`

### 11. `completion_records`
- `id` TEXT PK
- `listing_id` TEXT UNIQUE NOT NULL FK -> `listings(id)` (enforces 1 canonical completion per listing!)
- `listing_code` TEXT NOT NULL
- `listing_type` TEXT NOT NULL CHECK (listing_type IN ('Sale','Exchange','Donation'))
- `category` TEXT NOT NULL
- `owner_id` TEXT NOT NULL FK -> `users(id)`
- `recipient_id` TEXT NOT NULL FK -> `users(id)`
- `excluded_from_kpis` INTEGER NOT NULL DEFAULT 0
- `completed_at` TEXT NOT NULL
- `month_key` TEXT NOT NULL (`YYYY-MM`)

### 12. `notifications`
- `id` TEXT PK
- `user_id` TEXT NOT NULL FK -> `users(id)` ON DELETE CASCADE
- `title` TEXT NOT NULL
- `body` TEXT NOT NULL
- `listing_id` TEXT
- `read` INTEGER NOT NULL DEFAULT 0
- `created_at` TEXT NOT NULL
- Index: `idx_notifications_user_read` on `(user_id, read, created_at DESC)`

### 13. `reports`
- `id` TEXT PK
- `listing_id` TEXT NOT NULL FK -> `listings(id)`
- `listing_code` TEXT NOT NULL
- `listing_title` TEXT NOT NULL
- `reporter_id` TEXT NOT NULL FK -> `users(id)`
- `reason` TEXT NOT NULL
- `details` TEXT NOT NULL DEFAULT ''
- `status` TEXT NOT NULL CHECK (status IN ('Open','Resolved','Dismissed'))
- `resolution_note` TEXT
- `resolved_by` TEXT
- `created_at` TEXT NOT NULL
- `updated_at` TEXT NOT NULL
- UNIQUE `(listing_id, reporter_id)`

### 14. `audit_logs` (Append-Only)
- `id` TEXT PK
- `actor_id` TEXT NOT NULL
- `actor_name` TEXT NOT NULL
- `action` TEXT NOT NULL
- `target_type` TEXT NOT NULL CHECK (target_type IN ('listing','user','report','category','policy','auth'))
- `target_id` TEXT NOT NULL
- `previous_state` TEXT
- `new_state` TEXT
- `reason` TEXT NOT NULL
- `timestamp` TEXT NOT NULL
- SQLite `BEFORE UPDATE` and `BEFORE DELETE` triggers raise `ABORT` so audit logs are strictly append-only.

## Soft Deletion & Audit Strategy
- Listings use soft deletion (`status = 'Removed'`) so foreign keys in requests, reports, and completion records remain intact.
- Audit log records cannot be updated or deleted at the database trigger level.

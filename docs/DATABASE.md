# Database Schema & Design (MongoDB + Mongoose)

Database engine: MongoDB via Mongoose (`backend/src/models/mongoose.ts`).

## Collections & Schemas

All primary keys use string `_id` (`id` in API DTOs) to remain consistent with seeded IDs and REST contracts.

### 1. `colleges`
- `_id`, `name` (unique), `emailDomain`, `active`, `createdAt`

### 2. `collegerequests`
- `_id`, `institutionName`, `requesterEmail`, `status` (`Pending`), `createdAt`

### 3. `users`
- `_id`, `name`, `email` (unique, lowercase), `passwordHash`, `college`, `department`, `hostel`, `swapsCount`, `role` (`student|admin`), `verificationStatus` (`Pending|Verified|Suspended`), `suspensionReason`, `avatarUrl`, `initials`, `showDepartment`, `showHostel`, `allowHandoverContact`, `createdAt`, `updatedAt`
- Indexes: `{ email: 1 }` unique, `{ college: 1, role: 1 }`

### 4. `verificationtokens`
- `_id`, `userId`, `purpose` (`verify_affiliation|password_reset`), `tokenHash`, `expiresAt`, `usedAt`, `createdAt`
- Index: `{ userId: 1, purpose: 1 }`

### 5. `revokedtokens`
- `_id` (`jti`), `expiresAt`

### 6. `categories`
- `_id`, `name` (unique), `active`, `createdAt`

### 7. `apppolicies`
- `_id` (`pre_moderation_enabled`), `value` (`'true'|'false'`), `updatedAt`

### 8. `listings`
- `_id`, `code` (unique), `title`, `category`, `type` (`Sale|Exchange|Donation`), `status` (`Draft|Pending Moderation|Active|Reserved|Completed|Rejected|Removed`), `priceInr`, `exchangeFor`, `condition`, `campusScope`, `notes`, `imageUrl`, `imageAlt`, `ownerId`, `handoverSpot`, `handoverGuidance`, `moderationReason`, `createdAtMs`, `updatedAt`
- Indexes: `{ campusScope: 1, status: 1, createdAtMs: -1 }`, `{ ownerId: 1, status: 1 }`

### 9. `savedlistings`
- `_id`, `userId`, `listingId`, `createdAt`
- Index: `{ userId: 1, listingId: 1 }` unique

### 10. `interactionrequests`
- `_id`, `listingId`, `listingCode`, `listingTitle`, `listingType`, `listingImage`, `ownerId`, `proposerId`, `offeredItem`, `message`, `proposedTime`, `handoverSpot`, `status` (`Requested|Accepted|Rejected|Cancelled|Completed`), `ownerConfirmed`, `proposerConfirmed`, `createdAt`, `updatedAt`
- Indexes: `{ listingId: 1, status: 1 }`, `{ ownerId: 1, proposerId: 1 }`

### 11. `completionrecords`
- `_id`, `listingId` (unique — enforces 1 canonical completion per listing), `listingCode`, `listingType`, `category`, `ownerId`, `recipientId`, `excludedFromKpis`, `completedAt`, `monthKey`

### 12. `notifications`
- `_id`, `userId`, `title`, `body`, `listingId`, `read`, `createdAt`
- Index: `{ userId: 1, read: 1 }`

### 13. `reports`
- `_id`, `listingId`, `listingCode`, `listingTitle`, `reporterId`, `reason`, `details`, `status` (`Open|Resolved|Dismissed`), `resolutionNote`, `resolvedBy`, `createdAt`, `updatedAt`
- Index: `{ listingId: 1, reporterId: 1 }` unique

### 14. `auditlogs` (Append-Only)
- `_id`, `actorId`, `actorName`, `action`, `targetType`, `targetId`, `previousState`, `newState`, `reason`, `timestamp`, `createdAtMs`
- Mongoose `pre` hooks reject `updateOne`, `updateMany`, `findOneAndUpdate`, `deleteOne`, `deleteMany`, and `findOneAndDelete`.

## Concurrency & Integrity Strategy
- **Reservation conflict guard:** `Listing.findOneAndUpdate({ _id, status: 'Active' }, { $set: { status: 'Reserved' } })` guarantees atomic single-winner reservation on both standalone MongoDB and Atlas replica sets.
- **Canonical completion:** Unique index on `completionrecords.listingId` + atomic `confirmSide` precondition prevents duplicate completions.
- **Soft deletion:** Listings transition to `status: 'Removed'` to retain audit & interaction history.

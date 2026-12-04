# Error Handling Specification

## Standard API Error Format

All errors return JSON with this exact shape:

```json
{
  "success": false,
  "message": "Human-readable error summary",
  "code": "MACHINE_READABLE_CODE",
  "errors": [
    {
      "field": "priceInr",
      "message": "Sale listings require a positive integer price in INR."
    }
  ]
}
```

`errors` is omitted or `[]` when not field-specific.

## Standard Error Codes & HTTP Statuses

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Request body/query/param validation failed |
| 400 | `INVALID_OTP` | OTP invalid, expired, or already used |
| 400 | `INVALID_RESET_TOKEN` | Password reset token invalid/expired/used |
| 400 | `INVALID_IMAGE` | Unsupported or corrupt image file |
| 401 | `UNAUTHORIZED` | Missing, malformed, expired, or revoked token |
| 401 | `INVALID_CREDENTIALS` | Email or password incorrect |
| 403 | `FORBIDDEN` | Insufficient role or not resource owner |
| 403 | `VERIFICATION_REQUIRED` | Account is Pending and cannot perform protected action |
| 403 | `ACCOUNT_SUSPENDED` | Account is Suspended |
| 404 | `NOT_FOUND` | Resource does not exist or is not visible to caller |
| 409 | `DUPLICATE_EMAIL` | Email already registered |
| 409 | `DUPLICATE_REQUEST` | Active request already exists for this listing/proposer |
| 409 | `DUPLICATE_REPORT` | User already reported this listing |
| 409 | `STATE_CONFLICT` | Invalid state transition or concurrent reservation conflict |
| 413 | `PAYLOAD_TOO_LARGE` | Uploaded file or payload exceeds limit |
| 422 | `UNSUPPORTED_COLLEGE` | Selected college is not onboarded |
| 429 | `RATE_LIMITED` | Too many requests from client |
| 500 | `INTERNAL_ERROR` | Unexpected server error (stack trace hidden in production) |

## Centralized Error Middleware

- Controllers pass errors to `next(err)` (via `asyncHandler` wrapper).
- `AppError` subclass represents expected operational errors.
- Global `errorMiddleware` logs unexpected `5xx` errors safely (without secrets/passwords/tokens) and returns sanitized JSON.

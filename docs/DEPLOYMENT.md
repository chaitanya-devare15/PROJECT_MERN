# Deployment & Operations Guide

## Environment Variables

See `.env.example` (root and `backend/.env.example`):

- `PORT` (default `4000`): Backend HTTP port
- `NODE_ENV` (`development` | `test` | `production`)
- `JWT_SECRET`: High-entropy signing key (minimum 32 chars in production; server refuses to boot in `production` with default/missing secret)
- `JWT_EXPIRES_IN_SECONDS` (default `604800` / 7 days)
- `CORS_ORIGIN` (default `http://localhost:3000`)
- `MONGODB_URI` (default `mongodb://127.0.0.1:27017/reloop` in development/test; **required** in `production`, e.g. MongoDB Atlas SRV URI)
- `UPLOAD_DIR` (default `./backend/uploads`)
- `MAX_UPLOAD_BYTES` (default `3145728` / 3 MB)
- `SEED_DEMO_DATA` (`true` in dev/demo, `false` in clean prod)
- `DEMO_PASSWORD` (dev-only password for seeded demo accounts)
- `SERVE_STATIC` (`true` by default in `production` to serve `dist/`)

## Local Development

1. Copy `.env.example` to `.env` and set `JWT_SECRET`.
2. Start backend API server: `npm run backend:dev` (listens on `:4000`).
3. Start Vite frontend dev server: `npm run dev` (listens on `:3000`, proxies `/api` and `/uploads` to `:4000`).

## Production Build & Start

1. Build frontend: `npm run build` (outputs `dist/`).
2. Type-check backend: `npm run backend:lint`.
3. Run tests: `npm run backend:test`.
4. Start production server (`NODE_ENV=production` disables `/api/v1/auth/demo-switch` and dev OTP/reset hints; serves built `dist/` if `SERVE_STATIC=true`): `npm run backend:start`.

## Health Check & Logging

- `GET /api/v1/health` checks HTTP responsiveness and executes a MongoDB `admin().ping()` check.
- Structured JSON logs include timestamp, requestId, method, path, statusCode, durationMs, and userId (never logging passwords, tokens, OTPs, or secrets).

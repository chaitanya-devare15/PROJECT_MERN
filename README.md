# ReLoop — Campus-Based Sustainable Marketplace

Peer-to-peer campus exchange, sale, and donation marketplace for verified students (pilot: NIT Trichy).

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS (`src/`)
- **Backend:** Node.js v24, Express 4, TypeScript (`backend/src/`)
- **Database:** MongoDB + Mongoose (`backend/src/models/mongoose.ts`)
- **Testing:** Node.js built-in test runner (`node:test`) via `tsx`

## Requirements

- Node.js `>= 24`
- MongoDB (local `mongod` or MongoDB Atlas URI via `MONGODB_URI`)

## Installation & Environment Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy environment configuration:
   ```bash
   cp .env.example .env
   ```
   Set a strong `JWT_SECRET` (32+ characters) before running in `production`.

## Running Locally

Start both backend API (`:4000`) and Vite frontend (`:3000`, proxying `/api` and `/uploads`):

```bash
npm run backend:dev
npm run dev
```

## Testing & Verification

```bash
npm run backend:test
npm run backend:lint
npm run lint
npm run build
```

## Documentation

- AI Context & Specifications: [`/docs`](./docs/CONTEXT.md)
- API Contract: [`/docs/API_CONTRACT.md`](./docs/API_CONTRACT.md)
- Database Schema: [`/docs/DATABASE.md`](./docs/DATABASE.md)
- Deployment Guide: [`/docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md)

## Project Structure

- `src/` — React + TypeScript frontend
- `backend/src/` — Express layered backend (`config`, `routes`, `controllers`, `services`, `repositories`, `models`, `middlewares`, `validators`, `utils`, `constants`)
- `backend/tests/` — Unit and integration test suites
- `docs/` — Project context, requirements, architecture, API contract, security, and decision logs

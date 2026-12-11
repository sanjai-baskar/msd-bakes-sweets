# MSD Bakes and Sweets — Craft Bakery Ordering Platform

Mobile-first bakery e-commerce and ordering web application with 3 branch support, per-branch inventory, Cash on Delivery (COD), manual UPI screenshot payment verification, and a role-scoped Staff & Admin panel.

## Stack
- **Backend:** Node.js, Express 4, MongoDB + Mongoose, Zod, Sharp, Multer, Pino, JWT + rotating httpOnly refresh tokens
- **Frontend:** React 18, Vite, Tailwind CSS, React Router v6, TanStack Query, Zustand
- **Testing:** Vitest, Supertest, `mongodb-memory-server`

## Quick Start (Local Development)

1. **Configure environment variables:**
   Copy `.env.example` to `.env` in the repo root (or inside `server/`):
   ```bash
   cp .env.example .env
   ```
   Ensure MongoDB is running at `MONGODB_URI` (default `mongodb://localhost:27017/bakery`).

2. **Install dependencies:**
   ```bash
   cd server && npm install
   cd ../client && npm install
   ```

3. **Seed initial data (3 branches, 3 categories, 10 products, admin & staff users, settings):**
   ```bash
   cd server && npm run seed
   ```
   Default seeded accounts (change password after first login):
   - **Admin:** `admin@bakery.local` / `ChangeMe!2026`
   - **Staff (Main Street Branch):** `staff1@bakery.local` / `ChangeMe!2026`
   - **Customer OTP (dev mock mode):** any 10-digit phone + code `123456`

4. **Run dev servers:**
   ```bash
   # Terminal 1
   cd server && npm run dev   # http://localhost:4000

   # Terminal 2
   cd client && npm run dev   # http://localhost:5173
   ```

## Quality & Tests
```bash
# Server typecheck, build, and tests
cd server
npm run typecheck
npm run build
npm test

# Client typecheck and production build
cd client
npm run typecheck
npm run build
```

## Docker Compose
```bash
docker compose up --build
```
Then seed the MongoDB container once:
```bash
docker compose exec server node dist/seed/seed.js
```

## Deployment Notes
- Set strong random `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values in production.
- Terminate TLS (HTTPS) in front of the app so `Secure` refresh cookies and HSTS headers work properly.
- Keep `UPLOAD_DIR` outside any static public directory; payment proof images are served strictly via authenticated or 5-minute HMAC-signed routes.

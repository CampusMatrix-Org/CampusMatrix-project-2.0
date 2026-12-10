# CampusMatrix

CampusMatrix is a full-stack academic productivity platform for students and administrators.

## Live Deployment
- **Frontend:** https://campus-matrix-project-2-0-kjm2.vercel.app
- **API:** https://campusmatrix-api.vercel.app
- **Source:** https://github.com/JeewanthaJay/CampusMatrix

## Features
- Student portal: dashboard, tasks, calendar, exam countdown, focus timer, flashcards, study plan, analytics, AI assistant, personal library, notifications, settings/profile.
- Admin portal: dashboard, student management, resource moderation, system settings, admin profile.
- Secure auth: JWT login/register, forgot/reset password, role-based access (Student/Admin).
- File library: upload/preview/download study materials (stored with MongoDB fallback for cross-device access).

## Tech Stack
- Frontend: React + Vite
- Backend: Node.js + Express
- Database: MongoDB (Mongoose)

## Project Structure
- `frontend/` — React app
- `backend/` — Express API (`/api/v1`)
- `Contract/` — OpenAPI contract

## Setup

### 1) Backend
```bash
cd backend
npm install
cp .env.example .env   # Windows: copy .env.example .env
npm run dev
```
API runs on `http://localhost:8080`.

Seed an admin (optional):
```bash
npm run seed:admin
```

### 2) Frontend
```bash
cd frontend
npm install
cp .env.example .env   # Windows: copy .env.example .env
npm run dev
```
App runs on `http://localhost:5173`.

## Production Notes
- Set `VITE_API_URL` to your deployed API (e.g. `https://api.example.com/api/v1`).
- Set strong `JWT_SECRET` and real MongoDB/SMTP/Gemini credentials in backend `.env`.
- Build frontend: `npm run build` (output in `frontend/dist`).

## Deploying to Vercel

The app runs as **two Vercel projects** (one static frontend, one serverless API):

### Backend API
- **Root Directory:** `backend`
- The serverless entry point is `backend/api/index.js` and `backend/vercel.json` rewrites all requests to it.
- Set these environment variables in the Vercel project:
  - `MONGO_URI` — MongoDB Atlas connection string
  - `JWT_SECRET` — long random secret (do not reuse the development value)
  - `JWT_EXPIRE` — e.g. `7d`
  - `CLIENT_URL` — the deployed frontend URL (used in password-reset links)
  - `CORS_ORIGIN` — the deployed frontend URL (comma-separate multiple origins)
  - `GROQ_API_KEY`, `GEMINI_API_KEY` — AI providers
  - Optional email: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `FROM_NAME`, `FROM_EMAIL`
- Uploaded files are written to a temporary serverless directory and persisted in MongoDB, so previews survive instance restarts. Vercel limits serverless request bodies to about **4.5 MB**.

### Frontend
- **Root Directory:** `frontend`
- **Build Command:** `npm run build` | **Output Directory:** `dist`
- `frontend/vercel.json` adds the SPA fallback so deep links such as `/dashboard` work.
- Environment variable: `VITE_API_URL=https://<backend-domain>/api/v1` (must be present at build time).

After the frontend is deployed, update the backend `CORS_ORIGIN` and `CLIENT_URL` to the production frontend URL and redeploy the API.

## Quality Checks
- Frontend lint: `cd frontend && npm run lint`
- Frontend build: `cd frontend && npm run build`
- Backend syntax check: `node --check` on backend source files.

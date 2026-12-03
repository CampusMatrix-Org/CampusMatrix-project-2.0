# Free deployment guide

This repo is set up to deploy for free with:

| Part | Service | Free tier notes |
| --- | --- | --- |
| Frontend (React + Vite) | Render Static Site (or Vercel) | Free, global CDN, no sleep |
| Backend (Node + Express) | Render Web Service | Free, **sleeps after 15 min idle** (first request takes ~30–60s) |
| Database | MongoDB Atlas M0 | Free 512 MB cluster |

Uploaded files are also stored in MongoDB (`UploadedFile` collection), so they survive Render redeploys even though the backend disk is ephemeral.

---

## 1. MongoDB Atlas

1. Create a free **M0** cluster at <https://cloud.mongodb.com>.
2. **Database Access** → add a user with a password.
3. **Network Access** → add IP `0.0.0.0/0` (allow from anywhere; required for Render's dynamic IPs).
4. Copy the connection string:
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/<db>?retryWrites=true&w=majority`

## 2. Push the code

Everything is already committed to `sub-main` **and** `main`. Make sure `main` is on GitHub:

```bash
git push origin main
```

## 3. Deploy on Render (Blueprint — one click)

1. Sign in at <https://render.com> with GitHub.
2. **New → Blueprint** → select the `CampusMatrix-project-2.0` repo → branch `main`.
3. Render reads `render.yaml` and creates **two** services:
   - `campusmatrix-api` (backend, Node)
   - `campusmatrix-web` (frontend, static)
4. Fill the prompted environment variables:

| Variable | Value |
| --- | --- |
| `MONGO_URI` | your Atlas connection string |
| `CLIENT_URL` | `https://campusmatrix-web.onrender.com` |
| `GEMINI_API_KEY` | your Gemini key (optional) |
| `GROQ_API_KEY` | your Groq key (optional) |
| `FROM_EMAIL` / `SMTP_*` | optional, only for password-reset email |
| `VITE_API_URL` | `https://campusmatrix-api.onrender.com/api/v1` |

5. Click **Apply / Deploy**.
6. When the backend is live, check:
   `https://campusmatrix-api.onrender.com/api/v1/health`
   → `{"success":true,...}`
7. If you typed a different `VITE_API_URL` in step 4, open the `campusmatrix-web` service → **Environment** → fix `VITE_API_URL` → **Manual Deploy → Clear build cache & deploy**.

## 4. Create the admin account

In Render, open `campusmatrix-api` → **Shell**:

```bash
npm run seed:admin
```

Set `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` in the service environment first if you want different values (defaults are in `backend/src/scripts/seedAdmin.js`).

## 5. Alternative frontend: Vercel

If you prefer Vercel for the frontend:

1. <https://vercel.com> → **Add New Project** → import the repo.
2. **Root Directory**: `frontend`
3. Framework preset: **Vite** (build `npm run build`, output `dist`)
4. Environment variable: `VITE_API_URL = https://campusmatrix-api.onrender.com/api/v1`
5. Deploy. `frontend/vercel.json` already handles SPA routing.

Then set the backend `CLIENT_URL` to the Vercel domain.

## Local development

```bash
# backend
cd backend
cp .env.example .env   # then fill MONGO_URI, JWT_SECRET, etc.
npm install
npm run dev

# frontend
cd frontend
cp .env.example .env   # VITE_API_URL can stay http://localhost:8080/api/v1
npm install
npm run dev
```

## Notes / troubleshooting

- **First request is slow**: the free backend sleeps after 15 minutes. It wakes on the next request (30–60s). Upgrade to a paid instance to remove this.
- **CORS**: the backend currently allows all origins (`cors()`), so the deployed frontend can call it without extra config.
- **Rate limiting**: `app.set('trust proxy', 1)` is enabled in production so rate limits use real client IPs.
- **File uploads**: files are kept in MongoDB, so they still work after a redeploy; the 5 MB per-file limit still applies.
- **Secrets**: `backend/.env` is git-ignored and is **not** in the repo. Only add secrets in the Render dashboard.

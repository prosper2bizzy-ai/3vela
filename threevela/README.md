# 3vela

Product-link marketplace, split so the website and the API deploy separately.

- `frontend/` — static site (HTML, CSS, browser scripts, brand assets).
- `server/` — Node web service (API, sessions, marketplace, admin).
- `database/` — Supabase PostgreSQL schema.

The deployed website calls **https://threevela-backend.onrender.com**.  
Supabase project: **https://zyckrocnxwvpfemaieoi.supabase.co**.

## Deploy on Render

Use the Blueprint in `render.yaml`, or create the two services by hand.

### 1. Web service

- Root directory: `server`
- Build: `npm install`
- Start: `node server.js`
- Health check: `/health`
- Name the service `threevela-backend` so the host is `threevela-backend.onrender.com`.
- Set `SERVE_STATIC=0` and `NODE_ENV=production`.
- Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…`), and `SUPABASE_SECRET_KEY` (`sb_secret_…`).
- Do not set the legacy `anon` or `service_role` keys. The publishable key is the only Supabase key the browser receives (via `/api/auth/config`). The secret key stays on the API.
- After the static site exists, set `FRONTEND_URL`, `SITE_URL`, and `CORS_ORIGINS` to that exact origin (for example `https://threevela-frontend.onrender.com`) and redeploy the API. Sign-in cookies are cross-site, so this origin has to match.

### 2. Static site

- Root directory: `frontend`
- Publish directory: `.` (the frontend folder itself)
- Build command can be `echo 3vela static site`
- No API keys belong in the static site.

In the Supabase dashboard, allow `https://YOUR-STATIC-SITE.onrender.com/auth/callback.html` as a redirect URL, and turn on Google if you want Google sign-in.

## Accounts

Sign-up stays closed until the password is **strong**:

- at least 10 characters
- letters
- numbers
- a symbol

While typing, the bar and the field turn **red** for Weak, **orange** for Good, and **green** for Strong. The account is created only at Strong, and only after both consent boxes are checked (Terms and Privacy, and age 18+). The server rejects weaker passwords and missing consent.

## Local preview

From the project folder:

```bash
cd server
npm install
SERVE_STATIC=1 NODE_ENV=development npm run dev
```

On localhost the pages talk to that local server. Anywhere else they call `https://threevela-backend.onrender.com`.

Apply `database/schema.sql` in Supabase before using the live API. Never commit `.env` or put `SUPABASE_SECRET_KEY` in the frontend.

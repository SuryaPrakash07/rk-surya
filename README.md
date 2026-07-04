# RK Vasool — Public Backend + App

No login. No PIN. Anyone with the URL can open it and start using it —
this is the fully public version, meant for a single owner who doesn't
need to gate access.

## What's inside
- `server.js` — Express + SQLite API (borrowers, loans, collections, staff, expenses)
- `public/index.html` — the app, opens straight into the Dashboard, no sign-in screen
- `public/manifest.json` + `public/sw.js` — installable as an app icon on your phone

## Deploy it (Render.com) — about 10 minutes

1. Push this folder to a GitHub repo.
2. On [render.com](https://render.com): **New +** → **Web Service** → connect your repo.
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
3. Add one environment variable (optional, only if you want a custom DB path):
   | Key | Value |
   |---|---|
   | `DB_PATH` | `/data/rk-vasool.db` |
4. Add a persistent disk mounted at `/data` (Render disks require a paid
   **Starter** instance, ~$7/month — there is no free option for
   persistent storage on Render or any major host, unfortunately).
5. Deploy. Open the URL Render gives you — you're straight into the app,
   no login screen.

## ⚠️ Important — this is now genuinely public

Since there's no login, **anyone who has or guesses the URL can view and
edit all your data** — add/delete borrowers, loans, collections, everything.
Render URLs are long and hard to guess by accident, but they are not secret
or secured. Don't share the link publicly, and know that this trades away
security for simplicity. If you ever want basic protection back (e.g. a
single shared password) without the full staff-login system, just ask —
that's a small addition.

## Backing up your data as Excel
Tap **"Download Backup"** on the Dashboard anytime for a full `.xlsx`
snapshot of your data (Summary, Borrowers, Loans, Collections, Staff,
Expenses). One-way export only — editing that Excel file doesn't feed
back into the website.

## Local testing (optional)
```
npm install
npm start
```
Then open `http://localhost:3000`.

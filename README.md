# Next.js Login Demo

A Next.js multi-step login demo. Open the URL and enter credentials manually from `data/users.json`.

**Manual entry only:** blocks automated credential fill (Playwright `fill()`, extension/browser autofill, paste, and typical Chrome debugger CDP dumps). Keystroke timing, session-bound one-time challenges, and a client proof gate are required — typing by hand still works.

## Setup

```bash
npm install
```

## Run

```bash
npm run dev
```

Then open **http://192.168.29.191:5555/** (or `http://127.0.0.1:5555/` on this PC). Allow inbound TCP 5555 in Windows Firewall if connecting from another device.

## How the flow works

1. **Step 1 (`/`)** — enter a user ID. If it exists in `users.json`, the ID is stored in the session as `pending_user` and you are sent to `/password`. Unknown IDs show an error.
2. **Step 2 (`/password`)** — enter the password. A matching password sets `session.user`, clears `pending_user`, and redirects to `/dashboard`. A wrong password shows an error. Visiting `/password` without a pending user sends you back to step 1.
3. **Dashboard (`/dashboard`)** — shows the logged-in user’s name and role. Unauthenticated visitors are redirected to `/`.
4. **Logout (`/logout`)** — clears the session and returns to step 1.

# Menukar

Live QR menus for small restaurants. The owner edits from a phone; the diner
scans a printed code and sees the current menu, including what has just sold out.

**Stack:** Next.js 16 (App Router), TypeScript, PostgreSQL on Neon, Vercel

---

## Run it

### Deploy (free)

1. In the Vercel project, open **Storage**, create a **Neon** database on the free plan and connect it to this project. That adds `DATABASE_URL`.
2. For password reset emails, add `MAIL_USER` (a Gmail address) and `MAIL_PASS` (a Google app password) under **Environment Variables**.
3. Redeploy. The build runs `db/setup.mjs`, which creates the tables and a sample menu at `/m/sample-menu`.

### Local

```bash
npm install
cp .env.local.example .env.local   # paste your Neon connection string
npm run db:setup
npm run dev
```

---

## Routes

| Route | What it is |
|---|---|
| `/` | Landing page |
| `/login` | Email and password sign-in |
| `/dashboard` | Owner: menu, sold-out toggles, QR, banners |
| `/m/[slug]` | Public menu — the page behind the QR code |

---

## Decisions worth explaining

**Web, not a native app.** A diner will not install an app to read a menu.
Any friction between scanning and reading kills the product, so the customer
surface has to be a URL. The owner dashboard is responsive rather than native
for the same reason plus one more: one codebase, and fixes ship instantly
instead of waiting on app store review.

**Every write proves ownership in SQL.** The browser never talks to the database.
Server actions find the signed-in user from the session, and each write only
matches rows in restaurants that user manages, so changing an id in a request
changes nothing.

**Sign-in is small and standard.** Passwords are hashed with scrypt, session
tokens are random and stored only as hashes, cookies are HTTP-only, and repeated
wrong passwords are blocked for 15 minutes. Reset links are emailed, work once,
expire in 30 minutes and sign out every device. New emails are not verified yet.

**Neon instead of Supabase.** Supabase pauses free projects after a week without
use, which broke this demo. Neon sleeps when idle and wakes on the next request.

**Prices are integer paise.** `price_paise int`, never a float. Floating-point
currency produces rounding errors that show up as ₹89.99 where ₹90 was entered.

**The scan counter does one thing.** Anyone can call it, and all it can do is add
one to today's count for a restaurant that exists.

**The public menu is cached and refreshed on save.** It loads fast on poor
restaurant wifi, and an owner's change refreshes the page straight away.

**Constraints are in the schema.** Name lengths, price ceiling, and a slug
pattern are `CHECK` constraints rather than only client-side validation, because
client-side validation is a user-experience feature, not a security control.

---

## Deliberately not built yet

Table-side ordering, payments, image uploads, multi-outlet, staff accounts,
analytics charts. Each is a reasonable next feature and each is a reason a first
version never ships. They go in when a paying restaurant asks for them.

## Known limits

- Supabase's free tier pauses a project after 7 days with no database activity.
- No automated backups on the free tier — enable Pro, or schedule `pg_dump`,
  before real customer data is in here.
- Categories and items are ordered by a `position` column, but drag-to-reorder
  is not wired up in the UI yet.

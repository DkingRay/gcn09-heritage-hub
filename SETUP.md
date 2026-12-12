# Setup: database, logins and photos

The site uses:

- **Neon** (Postgres) for all data
- **Better Auth** for member and admin accounts (stored in the same Neon database)
- **Vercel Blob** (private) for member photos
- **Resend** for password-reset emails
- **Vercel** for hosting

## 1. Create the services

1. **Neon database.** In your Vercel project, open **Storage → Create → Neon**. This also adds
   `DATABASE_URL` to the Vercel project automatically.
2. **Blob store.** In the same **Storage** tab, create a **Blob** store and connect it to the
   project. This adds `BLOB_READ_WRITE_TOKEN`.
3. **Resend.** Create an account at resend.com, verify your domain (e.g. `gcn09set.org`) and create
   an API key.

## 2. Local settings

Copy `.env.example` to `.env` and fill it in. `.env` is ignored by git; never commit it.

| Setting | Where to get it |
|---|---|
| `DATABASE_URL` | Neon dashboard → **Connect** (or Vercel → Storage → your Neon database) |
| `BETTER_AUTH_SECRET` | Run `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
| `BETTER_AUTH_URL` | `http://localhost:3000` locally |
| `BLOB_READ_WRITE_TOKEN` | Vercel → Storage → your Blob store → `.env.local` tab |
| `RESEND_API_KEY`, `EMAIL_FROM` | Resend dashboard. Optional locally: reset emails are printed to the terminal instead. |

## 3. Create the tables

```
npm run db:migrate
```

This applies the SQL in `drizzle/` to the database in `DATABASE_URL`. After changing
`src/server/schema.ts`, run `npm run db:generate` to create a new migration, then `db:migrate`.

## 4. Make the first admin

1. Start the site (`npm run dev`) and register at `/membership/register`.
2. Run `npm run make-admin -- you@example.com`. This gives the account admin access and marks
   its membership active.
3. Sign in at `/admin-login`.

## 5. Vercel settings

In **Project Settings → Environment Variables**, make sure these are set for Production (and
Preview if you use preview deployments):

`DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`, `BETTER_AUTH_SECRET` (use a different value than
locally), `BETTER_AUTH_URL` (your live address, e.g. `https://gcn09set.org`), `RESEND_API_KEY`,
`EMAIL_FROM`.

Run `npm run db:migrate` against the production database before the first deploy (and after
any schema change).

## How access works

- New members register at `/membership/register`. The login and membership record are created
  together on the server; status starts as **pending**. Only an admin can change status,
  spotlight or notes.
- Every admin function checks on the server that the caller is signed in with the `admin` role.
- Member photos are private. `/api/photos/<member id>` serves a photo only to that member, to
  admins, or to anyone if the member is an active spotlight.

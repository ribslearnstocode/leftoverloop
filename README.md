# LeftoverLoop

**Good Food. Less Waste. Shared Campus.**

LeftoverLoop is a campus food surplus platform for Ashoka University. The administrator lists leftover food from messes, cafés, outlets and events. Students browse it, see how much is left, where to pick it up and until when, and go and collect it before it's wasted.

It also includes a just-for-fun page called **"What will happen if you eat our daily food?"**. Students take a live selfie with their camera (or upload a photo), Google Gemini transforms it into a realistic black-and-white Gigachad portrait, and they can download it, share it or email it to themselves.

---

## Architecture

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 (App Router, React 19), **static export** |
| Styling | Tailwind CSS v4, Lucide icons |
| Database | Supabase Postgres |
| Auth | Supabase Auth (email + password, admin only) |
| Images | Supabase Storage (`food-images` bucket) |
| AI and email | Supabase Edge Functions → Google Gemini and Resend |
| Hosting | GitHub Pages **or** Cloudflare (Pages or Workers static assets) |

**Why a static export?** GitHub Pages can only serve static files, so it can't run Next.js API routes or server actions. Instead:

- **All authorization happens in the database.** Every table uses Postgres Row Level Security. Writes go through RLS policies or `SECURITY DEFINER` functions that check `public.is_admin()`. The browser holds only the public anon key, which is designed to be public. Someone who calls the API directly gets the same restrictions as the website.
- **Secrets live only in Edge Functions.** The Gemini key, Resend key and signing secret are Supabase function secrets. They never appear in the frontend bundle.
- **Pages load data in the browser.** Pages are pre-rendered shells that fetch live data on load. They subscribe to Supabase Realtime and refetch on focus and every minute, so admin changes show up on open pages without a rebuild.

### Data model (`supabase/migrations/…_leftoverloop_schema.sql`)

| Table / function | Purpose |
|---|---|
| `admin_users` | Supabase Auth users who are administrators. Only writable from the SQL editor, so there is no public admin registration. |
| `outlets` | Messes, cafés, outlets and events, with their campus location. |
| `food_listings` | Every listing field, with CHECK constraints for validation. A trigger derives `status` automatically. |
| `collection_records` | One row per pickup, stored with kg and portions. Rows are kept when a listing is deleted, so statistics stay accurate. |
| `get_impact_stats()` | Live impact statistics computed from real records. Demo data is excluded. |
| `impact_statistics` (view) | Per-outlet impact report for the SQL editor. |
| `log_collection()` | Admin-only atomic pickup recording: locks the row, validates, decrements the quantity and writes the record. |
| `expire_listings()` | Marks listings past their deadline as expired. Runs every 5 minutes via pg_cron and whenever the site loads. |
| `meme_usage` | Rate-limit log for the meme feature. Stores a salted IP hash only, and is readable only by the service role. |

**Status rules (automatic):** no quantity left → *Fully Collected*; deadline passed → *Expired*; 25% or less of the original quantity left → *Running Low*; otherwise → *Available*.

**Who can see what:** students see a listing only if it is published **and** its "available from" time has arrived. Hidden listings and future listings are filtered out by RLS, not just by the UI.

---

## Setup

### 1. Create the Supabase project

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, then paste and run `supabase/migrations/20261127000000_leftoverloop_schema.sql`. Running it again is safe.
3. *(Optional, development only)* Run `supabase/seed.sql` to add **demo** outlets and listings. They're marked `[Demo]`, show a purple "Demo data" badge and are excluded from statistics. To remove them:
   ```sql
   delete from public.collection_records where is_demo;
   delete from public.food_listings where is_demo;
   delete from public.outlets where is_demo;
   ```
4. **Turn off public sign-ups:** go to **Authentication → Sign In / Providers** and switch off **Allow new users to sign up**.
5. *(Recommended)* Check that **Database → Extensions → pg_cron** is enabled. The migration schedules expiry every 5 minutes when it is available. Without it, expiry still runs whenever someone opens the site, and expired food is filtered out of public lists either way.

### 2. Create the first administrator

1. In Supabase, go to **Authentication → Users → Add user → Create new user**. Enter your email and a strong password and tick **Auto Confirm User**.
2. In the **SQL Editor**, run:
   ```sql
   insert into public.admin_users (user_id, email)
   select id, email from auth.users where email = 'you@ashoka.edu.in';
   ```
3. Sign in at `/admin/login/`.

To add another admin later, repeat these steps. To revoke access, run `delete from public.admin_users where email = '…';`.

### 3. Run locally

```bash
npm install
cp .env.example .env.local   # fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
npm run dev                  # http://localhost:3000
```

Both values are under Supabase **Project Settings → API**. Use the **anon / publishable** key, never the `service_role` key.

### 4. Set up "What will happen if you eat our daily food?"

This feature needs two Edge Functions plus API keys:

- **Gemini:** create an API key at [Google AI Studio](https://aistudio.google.com/apikey). Image generation uses `gemini-3.1-flash-image` by default. Override it with `GEMINI_IMAGE_MODEL` if Google releases a newer image model.
- **Style reference (optional):** set `CHAD_REFERENCE_IMAGE_URL` to a public JPEG, PNG or WebP URL. It's sent to Gemini as a style reference with each request. Without it, the prompt alone defines the style.
- **Email:** create a key at [Resend](https://resend.com) and verify a sending domain. `EMAIL_FROM` must use that domain.

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
cp supabase/functions/.env.example supabase/functions/.env   # fill in the values (this file is git-ignored)
npx supabase secrets set --env-file supabase/functions/.env
npm run deploy:functions
```

Set `ALLOWED_ORIGINS` to your site's origins (comma-separated, no trailing slash), for example `https://<user>.github.io,https://leftoverloop.pages.dev`.

**Safeguards built into this feature:**

| Safeguard | What it does |
|---|---|
| Consent | Users must confirm the photo is of them, or that they have permission. |
| Privacy | Photos are resized in the browser, which also strips EXIF and GPS data. The image goes to Gemini once and is **never stored**. Email addresses are not stored either. |
| Rate limits | Up to 5 transformations and 3 emails per IP per hour, tracked in `meme_usage`. |
| Signed images | The email function only sends images the transform function produced in the last hour, verified by an HMAC token. Nobody can use it to mail arbitrary content to arbitrary addresses. |
| Origin check | Requests are rejected unless they come from `ALLOWED_ORIGINS`. |

If Gemini or Resend isn't configured, the page shows a friendly "not configured yet" message. The rest of the site works normally.

---

## Deployment

The build output is a plain static folder, `out/`, so it runs on any static host.

### GitHub Pages

1. Push the repository to GitHub, using the `main` branch.
2. Go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Go to **Settings → Secrets and variables → Actions → Variables** and add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - *(optional)* `NEXT_PUBLIC_BASE_PATH`. Leave it unset to detect the path automatically: `/<repo>` for project sites, empty for custom domains.
4. Push to `main`. `.github/workflows/deploy-github-pages.yml` lints, builds and deploys the site.
5. Add the Pages URL, for example `https://<user>.github.io`, to `ALLOWED_ORIGINS` in your function secrets.

### Cloudflare Pages (Git integration)

| Setting | Value |
|---|---|
| Framework preset | None |
| Build command | `npm run build` |
| Build output directory | `out` |
| Environment variables | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NODE_VERSION=24` |

`public/_headers` adds security and caching headers on Cloudflare.

### Cloudflare Workers (static assets)

```bash
npm run deploy:cloudflare   # builds, then `wrangler deploy` using wrangler.jsonc
```

Put the `NEXT_PUBLIC_*` values in `.env.local` (or export them) before building. They're baked in at build time.

> Changing the `NEXT_PUBLIC_*` values requires a rebuild. Listings, outlets and statistics never do, because they're loaded live from Supabase.

---

## Admin guide

- **Add a listing:** go to Dashboard → **Add New Food Listing**. Fill in the food, outlet, exact pickup location, quantity, unit, estimated weight per unit, FREE or DISCOUNTED (with a price), timing, allergens and storage, then upload a photo (JPEG, PNG or WebP, up to 5 MB).
- **Record pickups:** click **Log pickup** and enter how much was taken. This decrements the quantity and feeds the impact statistics.
- **Mark collected:** after a confirmation, this records the remaining quantity as collected and removes the listing from the public list.
- **Hide / Publish:** temporarily marks food as unavailable without deleting it.
- **Edit:** changes any field. Editing the quantity is for corrections. Use *Log pickup* for collections so the statistics stay accurate.
- **Delete:** removes the listing and its photo after a confirmation. Pickup records are kept.
- **Outlets:** manage the messes, cafés and events. An outlet that still has listings can't be deleted.
- **Filters:** Active, Collected, Expired, Hidden or All, plus search.

**How the statistics are calculated:** *food rescued (kg)* is the quantity collected × weight per unit. Listings measured in kg or litres count directly. *Portions redistributed* counts collected units for non-weight units. Demo data is always excluded.

---

## Project structure

```
src/app/                    Routes (all statically exported)
  page.tsx                  Homepage: hero, live stats, latest food, how it works, about
  food/                     Browse with search and filters; details/?id=… for one listing
  daily-food-effect/        "What will happen if you eat our daily food?"
  about/
  admin/                    login/, dashboard, listings/new, listings/edit?id=…, outlets/
src/components/             UI (food cards, admin table and forms, dialogs, states)
src/lib/                    Supabase client, auth hook, data hooks, Zod validation, formatting
supabase/migrations/        Schema, RLS, functions, storage, cron
supabase/seed.sql           Demo data (development only)
supabase/functions/         Edge Functions: daily-food-effect, share-daily-food-effect
.github/workflows/          GitHub Pages deployment
wrangler.jsonc              Cloudflare Workers config
```

Validation happens twice: in the browser with Zod (`src/lib/validation.ts`) and again in Postgres with CHECK constraints, triggers and function checks. The database is the final authority.

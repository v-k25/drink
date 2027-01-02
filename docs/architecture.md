# Backend architecture

How Socifer's server code and database fit together, and why. Updated 2026-12-25.

## Layers

```
app/            pages, components, server actions   what a visitor sees and sends
  */model.ts, list.ts, listing.ts, bottle.ts, …    rules: plain functions, no I/O, each with a check script
server/         the only code that talks to Supabase or reads its keys
supabase/       migrations and database tests. Check README.md for pending releases.
```

| File | Does |
|---|---|
| `server/supabase.ts` | Address, keys, timeout, caching and the "did we get every row" test. Everything else in `server/` goes through it |
| `server/catalogue.ts` | Reads the drinks catalogue |
| `server/recipes.ts` | Reads the publishable recipes |
| `server/waitlist.ts` | Adds an early access sign-up |
| `server/venues.ts` | Adds a venue's partnership enquiry |
| `server/reviews.ts` | Reads approved reviews; adds, changes and deletes a signed-in person's own |
| `server/accounts.ts` | Supabase Auth: send code, verify, refresh, sign out |
| `server/age-gate.ts` | The age-check cookie |

Rules, enforced by `scripts/server-check.cjs`:

- Every file in `server/` starts with `import 'server-only'`, so the build fails if browser code imports it.
- No other file reads a Supabase key or calls Supabase.
- Server actions check their input and choose what the visitor sees. They hold no database code.

## Database

```
companies ─< brands ─< products >─ drink_categories
                          │  └──── flavours
                          └─< product_packs          catalogue (view) = one row per active pack

drinks (recipes)     waitlist_subscribers     venue_enquiries     profiles ── auth.users
reviews: one person (auth.users) on one pack (product_packs) or one recipe (drinks)
```

| Table | Holds | Public can | Server can |
|---|---|---|---|
| `companies`, `brands`, `drink_categories`, `flavours`, `products`, `product_packs` | The drinks catalogue: 136 drinks in 141 packs | Nothing | Read |
| `catalogue` (view) | The six fields the app needs | Nothing | Read |
| `drinks` | 79 cocktail and mocktail recipes (sources and rules: `docs/recipe-sources.md`) | Read published ones | Read published ones |
| `waitlist_subscribers` | Early access emails | Nothing | Insert form fields with consent |
| `venue_enquiries` | Venues' partnership enquiries, with a name and phone number | Nothing | Insert form fields with consent |
| `reviews` | Stars, a comment and a name for a bottle or recipe; one per person per drink | Read approved ones, without the writer. Signed in: add, change and delete their own | – |
| `profiles` | One row per login | Signed in: their own row | – |

- A **product** is a drink ("Tuborg Strong"). A **pack** is what a shop sells: size, bottle/pint/can, price. Its `sku` is the sheet's JPR id.
- Prices are whole paise. `price_paise` is the midpoint of the sheet's range, calculated by the database.
- `drinks` is not linked to the catalogue. Recipes and bottles meet in the app by spirit name (`app/find-my-drink/pairing.ts`). Find a Drink's questions and top 5 are in `sip.ts`; its bottle tastes are the `products.taste` column, through the `catalogue` view.

## Decisions

**One saved read per dataset.** The catalogue and the recipes are each read whole, in one request, and saved for five minutes. After that the next visitor still gets the saved copy at once and it refreshes behind them, so a change in the database shows from the second visit after those five minutes. Once a copy is saved, a database outage does not take the tools down. The recipe page and "More like this" pick from the saved recipes.

**Never page a cached read.** Next saves 200 responses only. The old catalogue read asked for a range, got 206, and so was fetched from Tokyo on every visit. A dataset over 1,000 rows (Supabase's limit per request) fails closed and needs a new approach.

**Fail closed.** A missing row, a wrong type or an unpublished recipe fails the whole read, and the page says so. It never shows part of a list.

**A view, not a copy.** `catalogue` joins the tables on each read. That takes 0.4 ms, so a stored copy would only add something to keep in step.

**Two keys.** The anon key goes through Row Level Security. The server sends the secret key only to our own project for catalogue reads, account checks and the two form inserts. It bypasses RLS. Migration 20270102000001 limits service_role on both form tables to inserting named columns. The waitlist insert trigger checks the source, interests and consent version. Both actions validate consent and enforce rate limits before writing.

**Reviews wait for approval.** A new or changed review is `pending`; someone sets it to `approved` or `rejected` in Supabase Studio (Table Editor, `reviews`). The database enforces it: a visitor has no right to set the status or the writer, and a trigger sends an edited review back to `pending`. A review belongs to one pack; the app shows it on every size of that bottle (same brand and name). Reads are saved for five minutes, so an approved review can take that long to show.

**Nothing is public by default.** Supabase gives its public roles full rights on every new table and function. Migrations `…003` and `…005` turn that off, so each new table needs a policy and a grant.

**Content policy with `'unsafe-inline'`.** Next puts inline scripts in every page. The stricter option, a nonce, would stop pages being prebuilt.

**Functions run in Mumbai** (`vercel.json`), next to the visitors. The database is in Tokyo, and with saved reads only account calls and refreshes make that trip.

## Changing things

**The drinks.** Edit the Google Sheet, download it as xlsx, then:

```
python scripts/catalogue-import.py drinks.xlsx > catalogue.sql
```

Read the SQL and run it. It is one transaction, safe to repeat, and switches off products that left the sheet instead of deleting them. Update `scripts/fixtures/catalogue.json` to match and run `node scripts/live-catalogue-check.cjs`.

**The schema.** Add a dated file to `supabase/migrations/`; never edit one that is live. See `supabase/README.md`.

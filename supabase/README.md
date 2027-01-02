# supabase/

The database behind Socifer, on the existing EkQuarter Supabase project. How it is used and why: `docs/architecture.md`.

The migration history was reconciled with production on 2026-12-25. Never edit an applied migration. Add a later one.

### Private form inserts — applied 2027-01-02

Release sequence for reference. Do not reapply the migration.

1. Check other EkQuarter clients for direct form writes or service-role reads, edits or deletes on these two tables. Those permissions will be removed. Confirm the existing server secret and service-role insert grants for both tables before switching writers.
2. Deploy the server writers first. Verify both form paths with approved test data. The secret-key origin guard must remain enabled. Confirm the application is using the new writers before closing anonymous access.
3. Apply only `20270102000001_private_form_inserts.sql` in a single transaction through the migration runner. Verify effective grants and RLS, then check both forms and case-insensitive duplicate handling. Run `tests/private_form_inserts.sql` only on a disposable migrated database with the three Supabase roles.
4. For rollback retain the server writers and fix permissions forward. An older anonymous writer will fail after the cutover. Restoring anonymous access would reopen direct submissions and needs separate review.

| File | What |
|---|---|
| `20260801000001_profiles_baseline` | `profiles`, `set_updated_at`, `handle_new_user` |
| `20260801_waitlist_subscribers_baseline` | `waitlist_subscribers`, insert only |
| `20260802_drinks_baseline` | `drinks`: the recipes (structure only, no rows) |
| `20260803_planner_products_baseline` | The old catalogue, dropped by `20261225000004` |
| `20261104_socifer_account_exists` | The existing-account check, server only |
| `20261225000001_catalogue_tables` | The new catalogue tables and the `catalogue` view |
| `20261225000002_catalogue_data` | Its 141 packs, from the owner's sheet |
| `20261225000003_access_hardening` | Least-privilege policies and grants, advisor fixes |
| `20261225000004_drop_planner_products` | Removes the old catalogue |
| `20261225000005_function_defaults` | New functions are private until granted |
| `20261226000001_opendrinks_recipes` | 29 Open Drinks recipes; Mimosa's base becomes wine |
| `20261226000002_catalogue_flavour_abv` | Flavour and alcohol % in the `catalogue` view |
| `20261226000003_venue_enquiries` | `venue_enquiries`, insert only |
| `20261228000001_catalogue_taste` | Taste in the `catalogue` view |
| `20261229000001_reviews` | `reviews`, approved before they show |
| `20270102000001_private_form_inserts` | Server-only venue and waitlist inserts (applied) |

The baselines describe tables that existed before the repo did. Two things are in the database and its backup but in no file: the 50
older recipe rows, and 12 column comments on `drinks`.

`planned/booking_phase1.sql` is **not applied** (B11, request-to-book). Its rules are mirrored in `app/bookings/booking.ts` and
checked by `scripts/booking-check.cjs`. `seed/booking_demo.sql` is test data for it, for a staging database only.

The `ensure_rls` event trigger and `rls_auto_enable()` belong to Supabase's "automatically enable RLS" setting, not to a migration.

## Applying a migration

1. Back up: `pg_dump -Fc -n public -n auth -n supabase_migrations -f backup.dump "$SUPABASE_DB_URL"`. Keep it out of git; it holds email addresses.
2. Try the file on a restored copy.
3. Run it with `psql -1 -v ON_ERROR_STOP=1 -f <file>` and add its version and name to `supabase_migrations.schema_migrations` in the same transaction.
4. Check the Supabase security and performance advisors.

The direct address in `SUPABASE_DB_URL` needs IPv6. Without it, use host `aws-0-ap-northeast-1.pooler.supabase.com` and user `postgres.<project ref>`.

## Before 2026-12-25

The live history held 21 entries written in Studio that matched no file. They were replaced by the file names above; their SQL is in
the 2026-12-25 backup. What became of each:

| Remote version / name | Repo file |
|---|---|
| 20260815142117 ekquarter_core_tables | `20260802_drinks_baseline`, `20260801000001_profiles_baseline`, `20260801_waitlist_subscribers_baseline` (quiz tables: removed) |
| 20260815142832 ekquarter_rls_and_auth_bootstrap | same three baselines (RLS, policies, `handle_new_user`) |
| 20260815142932 ekquarter_seed_drinks | row data, not in repo SQL (content is in Studio and `scripts/recipe-catalogue/`) |
| 20260815143810 ekquarter_revoke_rpc_exposure | folded into the baselines' function grants |
| 20260817072538 ekquarter_quiz_throttle_fix | removed (quiz feature retired) |
| 20260824121716 segment_waitlist_for_early_access | `20260801_waitlist_subscribers_baseline` |
| 20260824122227 drop_redundant_waitlist_email_constraint | `20260801_waitlist_subscribers_baseline` |
| 20260917033539 party_plans | removed (account save dropped 2026-10-12; table and function dropped remotely in B9 Step 2) |
| 20260925033248 drink_recipe_provenance | `20260802_drinks_baseline` |
| 20260927204510 recipe_essentials_unknowns | `20260802_drinks_baseline` |
| 20260928103310 recipe_quality_publication_gate | `20260802_drinks_baseline` |
| 20260928111903 recipe_saves_and_moderated_community | removed (community retired) |
| 20260928112657 recipe_community_read_indexes_and_private_limit_policy | removed |
| 20260928112832 recipe_community_owner_and_save_indexes | removed |
| 20261003074112 jaipur_planner_products | `20260803_planner_products_baseline` |
| 20261004051202 create_protected_planner_products_candidate_20261004 | removed (staging copy, already dropped) |
| 20261004062358 remove_false_mrp_defaults_from_planner_candidate | removed (staging copy) |
| 20261004091643 create_protected_planner_products_backup_20261004 | removed (backup copy, already dropped) |
| 20261004091848 remove_false_mrp_defaults_from_live_planner_products | `20260803_planner_products_baseline` |
| 20261004101645 remove_obsolete_planner_staging_and_backup | removed (nothing left to describe) |
| 20261004155617 remove_planner_product_source_columns | `20260803_planner_products_baseline` |

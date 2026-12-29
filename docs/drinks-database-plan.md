# Drinks database rebuild (Phase 1)

Status: **done, 2026-12-25.** The new catalogue is live and the old table is gone. How it works now: `docs/architecture.md`.

Source: the owner's Google Sheet "JAIPUR (RAJASTHAN) MASTER ALCOHOL DATABASE", read 2026-12-25 (SHA-256 of the xlsx export starts `be17d627c67f`).

## Backup

The owner resumed the project and set `SUPABASE_DB_URL` on 2026-12-25. Taken the same day with `pg_dump` 17, read-only, into `C:\Users\vritr\Backups\socifer-db-2026-12-25\` (outside git and OneDrive, because it holds email addresses and logins):

| File | Holds |
|---|---|
| `app-schemas.dump` | `public`, `auth`, `storage`, `supabase_migrations` |
| `full-database.dump` | The whole database |
| `public.sql` | `public` as readable SQL |

`app-schemas.dump` was restored into a local Postgres 17 with no errors. All 42 tables matched the live database on row count and content checksum. The other two files were written without errors but not restored.

The project will pause again after about a week of low activity while it is on the Free plan.

## What was there before

The live database on 2026-12-25, before the change.

| Table | Rows | Used by | In this phase |
|---|---|---|---|
| `planner_products` | 1,311 | `app/party-planner/catalogue-server.ts`, for Party Planner and Find a Drink | Replaced and dropped |
| `drinks` | 50 | `app/find-my-drink/queries.ts` (cocktail and mocktail recipes) | Not touched |
| `waitlist_subscribers` | 1 (the 2026-10-13 log says 4; no record of why) | `app/early-access/actions.ts` | Kept |
| `profiles`, `auth.users` | 1, 3 | `app/account/` | Kept. The project is shared with EkQuarter, so these include its logins |

## Cocktails

`drinks` has no foreign key or stored id pointing at `planner_products`. Its only foreign key is to itself (`zero_proof_alt_id`). Recipes and bottles meet only in app code, by spirit name (`spirit.ts`). Replacing the products cannot orphan a recipe, so no cocktail row changes. The row count and a checksum of `drinks` are compared before and after the import.

## Spreadsheet findings

141 products. No duplicate ids, no duplicate brand and variant pairs, no missing cells, and every minimum, maximum and median price agrees.

**Fixed during import** (the list is at the top of `scripts/catalogue-import.py`; the sheet still has the slips)

| Rows | Problem | Fix |
|---|---|---|
| JPR_065, JPR_066 | Carlsberg Elephant pack types are swapped: a 650 ml "Can", and a 500 ml "Bottle" named "Canned". The older file had them the right way round | Swap the pack types back |
| JPR_146 to JPR_148 | "Third Eye Distilleries", but "Third Eye Distillery" on JPR_111 and JPR_144 | One company, "Third Eye Distillery" |
| JPR_053/054, 059/060, 061/062, 065/066, 068/069 | The same beer listed twice, as a bottle and a can | One product with two packs. Both ids are kept |
| JPR_155 | Kati Patang has no variant, only the brand name again | "Saffron Lager", from the label in its picture |
| JPR_016, JPR_017 | Imperial Blue and Blenders Pride called "Scotch"; both are Indian whiskies | "Superior Grain Whisky Blend", "Rare Premium Blended Whisky" |
| 14 rows | Picture of another product (table below) | Two pairs swapped back, ten left empty |
| All | "Fallback Placeholder URL" contains the text `[suspicious link removed]` | Column not imported |
| All | "Image Asset ID" and "Image Storage Path" name files that do not exist, and JPR_066 is `#REF!` | Columns not imported |

**For the owner to correct in the sheet**

- **Prices are estimated ranges** with no source or date, and some are far from the October listings:

| Product | Sheet median | Listed, 3 Oct 2026 |
|---|---|---|
| Tanqueray 750 ml | ₹2,900 | ₹2,045 |
| Smirnoff No. 21 750 ml | ₹1,325 | ₹970 |
| Johnnie Walker Red 750 ml | ₹2,550 | ₹1,970 |
| Jaisalmer 750 ml | ₹3,550 | ₹5,265 |
| Indri 750 ml | ₹3,800 | ₹5,250 |
| Budweiser Magnum 650 ml | ₹212.50 | ₹280 |

  The app now says "Estimated Jaipur prices; shops may differ".
- **JPR_086 Old Monk Gold Reserve** says 7 years; the bottle pictured says 12.
- **Wrong pictures** (Drive links opened and viewed):

| Row | Should show | Shows |
|---|---|---|
| JPR_003 | Godawan 01 | Godawan 02 |
| JPR_017, JPR_018 | Blenders Pride Rare; Reserve Collection | Each other's bottle |
| JPR_020 | 8PM Original | 8PM Premium Black |
| JPR_028 | Original Choice | McDowell's Signature Gold |
| JPR_057 | Kingfisher Premium | Kingfisher Ultra |
| JPR_061 | Tuborg Strong | Tuborg Scotch Malt |
| JPR_065, JPR_066 | Elephant bottle; can | Each other's pack |
| JPR_120 | McDowell's brandy | McDowell's Luxury whisky |
| JPR_127 | Grover Zampa | Fratelli Classic Shiraz (same file as JPR_128) |
| JPR_138 | Bro Code Shotgun 15% can | Bro Code Crafted Brut 10% bottle |
| JPR_140 | Bira IPA can | Bottle |
| JPR_160 | Magic Moments mango | Magic Moments orange |

  Worth a look too: JPR_014 (shows "Rare"), JPR_031 (shows "Blue"), JPR_062 (shows "Gold").

**For information**

- The sheet's title says 160 products. 19 rows from the older 160-row file are gone: 18 beers (including both Heinekens, Hoegaarden and Bira White) and the brandy JPR_118. Treated as deliberate.
- The catalogue shrinks a lot: 52 whiskies, 21 beers, 18 vodkas, 15 rums, 13 gins, 9 wines, 7 ready to drink, 5 brandies, 1 agave spirit, no liqueurs.
- Images are links to Google Drive pages. The copies embedded in the sheet average 1.4 MB. The app does not show product photos today, so the links are stored and not displayed. Hosting proper copies is a separate step.

## Import

`supabase/migrations/20261225000001` to `…004`. Rehearsed on a restored copy first, then run on the live database in one transaction.

- 35 companies, 90 brands, 9 categories, 14 flavours, 136 products, 141 packs.
- All 141 packs match the sheet on 13 fields, allowing for the fixes above.
- `drinks`, `profiles`, `waitlist_subscribers` and the logins have the same row counts and checksums as before.

## Effect on the tools

- Find a Drink and Party Planner show all 141 packs with the sheet's own names. The old clean-up code would have shown 98.
- Find a Drink needs two bottles to recommend a spirit, so it never recommends tequila (one bottle) or liqueur (none).
- The Planner's tequila choice has one option.

## Undo

Restore `planner_products` from `app-schemas.dump` and check out the commit before this change.

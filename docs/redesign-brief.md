# Redesign brief

Written 2026-12-25 for a new chat. Status: **the owner rejected the first four directions on 2026-12-26 and wants a simple, modern design with no gimmicks. Three plain versions were then rejected too, for having no appeal. Three photo-led looks (Fresh, Bold, Sunny) are waiting for a pick; see `reports/Socifer visual inspiration.md`.** This overrides the "fun" and "awe" goals below where they conflict.

- Report: `reports/Socifer redesign directions.md` (notes in `research_notes/`)
- Mockups and plans: https://claude.ai/artifact/KtKzAKwLiTqoZZHPzpVMab (private until shared)

## The ask

The site's look and flow should be made much better, or redone completely.

- The owner doesn't like the current colours or how the site looks. They can't say what they want instead, so they need options to react to.
- It should be **extremely fun and easy to use**. People should be in awe looking at it and using it, and it must stay just as efficient.
- It must not look like AI slop.
- We have full authority over how it looks and how it flows.

**What the owner likes:** the idea behind the name. Soci (social) + fer (Lucifer), the shape of the horned logo, and a site that goes from dull and colourless to colourful as you explore.

**What they don't like about that idea:** how it is done now. Today it is a filter: black-and-white landing photos that turn to colour under the cursor, or on scroll on a phone. The tools don't take part at all. Keep the idea, find a better way to do it.

## Order of work

1. Research the experience, look and flow, starting with the live site as it is.
2. Plans and mockups, on a page the owner can open and compare. Show clearly different directions, not one direction in several colours.
3. The owner shortlists one style, for each page.
4. **Only then** write app code. No design code before a style is picked.

## Pages

| Page | Job |
|---|---|
| `/` | Says what Socifer is, leads to the tools, collects early access sign-ups. Bookings aren't open |
| `/party-planner` | Guests and budget in, a shopping list out |
| `/find-my-drink` | Four questions, then a spirit, its bottles and cocktail ideas |
| `/find-my-drink?mode=browse`, `/find-my-drink/[id]` | 50 recipes, and one recipe |
| `/sign-in`, `/sign-up`, `/account` | Email code, no password |
| Age check, loader, 404 | Shared |

## Already tried

| Look | What the owner said |
|---|---|
| Pre-Party: plum and marigold, rounded | Approved 30 Oct 2026, then "doesn't look premium and happening" |
| Sodium | "Horrible" |
| Ink & Bone | "Okay-ish" |
| Velvet Room, Emerald Night, Deep Water | Mocked, not chosen |
| **Black Tie** (live now): black, bone, champagne, one hot pink, wide capitals, square corners | Approved 1 Nov, now disliked |

Boards: [Velvet Room, Black Tie, Emerald Night, Deep Water](https://claude.ai/artifact/GzCZwkJWVczG5T1cmUqC28), [Pre-Party, Sodium, Ink & Bone](https://claude.ai/artifact/5ACGtEEdZn8wKknfZzZiUU), [tools flow](https://claude.ai/artifact/StAsgBCuAU9hw1xq9N8xtN).

Two looks were approved from mockups and disliked once built. So let the owner use something that moves, on a phone, before they choose.

Smaller reactions worth knowing: the owner called the phone layout "horrible" when work was led by desktop. They rejected several devil faces before "The Devil's Circle", where the logo's O wakes up, and later replaced the loader with "Pour", picked from six live previews.

## Keep

- The name, and the idea behind it. The horned O logo keeps its shape. Its colour is open.
- **Phone first.** Most visitors are on phones. Judge everything at 390 and 320px with touch.
- **Plain, short copy.** No slogans, puns or marketing words.
- **Honest claims.** Bookings aren't open. Prices are estimates.
- The age check, the consent wording, and what the forms send (`app/early-access/actions.ts`, `app/account/`).
- What the tools do: `list.ts`, `model.ts`, `spirit.ts`, `bottles.ts`, saved drafts and shareable web addresses. Their layout and steps can change.
- WCAG 2.2 AA, a version for people who turn motion off, and today's speed.
- The database and `server/` (`docs/architecture.md`). A redesign needs no backend work.

## Answered by the owner, 25 Dec 2026

- **Colour:** they don't like the colour theme, hot pink included. The logo's shape is fine; its colour can change.
- **Light or dark:** no restriction. Offering both may be best, so show each direction in light and dark.
- **A site they like:** LivCheers (livcheers.com), for how it works, not how it looks. Study its flow: what it asks, in what order, and how fast it gets to an answer. Don't copy its look, wording, pictures or data.

## Still open

- Photos: everything so far is stock. There are no bottle photos in the app, only drawings.

## Practical

- Build with `node node_modules/next/dist/bin/next build`, start with the same path and `start`. `pnpm` isn't on the PATH.
- Playwright for screenshots: set `PLAYWRIGHT_MODULE` to `%APPDATA%/npm/node_modules/n8n/node_modules/playwright-core` and `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to the `chrome.exe` under `%LOCALAPPDATA%/ms-playwright/chromium-1248/`.
- The deployed site is behind a Vercel login. `drink-wheat.vercel.app` is an old site, not this one.
- 10 browser checks in `scripts/` test the current layout and will need updating with it.

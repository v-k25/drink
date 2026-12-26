# Recipe sources

| Recipes | Source | Terms |
|---|---|---|
| 35 cocktails (`dn-`) | drinknation.com | Ingredient facts only; wording and steps are ours. No licence from the site |
| 15 mocktails (`mm-`) | mindfulmocktail.com | As above |
| 29 cocktails (`od-`) | [Open Drinks](https://github.com/alfg/opendrinks), read 2026-12-26 | MIT, notice below. Wording and steps are ours |

**Rule (owner, 2026-12-26):** a cocktail stays only if the drinks catalogue has a bottle of its base spirit.
`unstocked()` in `app/catalogue/bottle.ts` tests it. `scripts/recipe-guided-check.cjs` runs it on the test data and
`scripts/live-catalogue-check.cjs` on the live database; run the second after any change to the catalogue or the recipes.
Mocktails have no base spirit, so the rule does not apply to them. It covers the base only, not liqueurs or bitters.

**Cocktails that also need a liqueur, Campari or vermouth** (11 today, such as Negroni) stay, because the catalogue may add
those bottles. People find them by browsing or searching. The filter panel (spirit, method, number of ingredients) and the
quiz's cocktail ideas leave them out. The words are `UNLISTED_BOTTLES` in `app/find-my-drink/recipe.ts`; when the catalogue
gains one, the guided check fails until its word is removed.

**Changing an Open Drinks recipe:** edit `scripts/recipe-catalogue/opendrinks.cjs` and run it. It writes the SQL, the test
data and the taste and pantry reviews together. The SQL lands in `supabase/planned/`; apply it as a new migration. Where we differ from the source, its `note` says how. Recipes that
Open Drinks credits to another recipe site were left out. For two we kept, the source's link is only to a syrup page
(Kokum Sting) or a photo (Mulled Wine).

**Photos** of the `od-` recipes, and of nine older ones whose generated picture didn't match the recipe, are from
Wikimedia Commons (CC BY, CC BY-SA or public domain), cropped and resized. The photographer and
licence are in `app/find-my-drink/photo-credits.json` and must stay visible on the recipe page. `shows` marks a photo of a
similar drink. The cropped CC BY-SA photos stay under the same licence. The other 41 pictures are generated. Credits for
the photos on Home are on `/terms`.

## Open Drinks licence

MIT License

Copyright (c) 2019 Alfred Gutierrez

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

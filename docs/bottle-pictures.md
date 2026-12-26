# Bottle pictures

`public/images/bottles/<pack id>.webp`, 300×400. Made 2026-12-26 from the pictures linked in the owner's sheet (`product_packs.image_source_url`), at the user's request: trimmed, put on one 3:4 canvas, nothing drawn over. `app/catalogue/pictures.json` lists the packs that have one; any other pack shows the drawing of its kind.

129 of 141 packs have a picture.

**No picture (12).** The sheet's picture shows a different product, so it isn't used.

- Removed at import (`docs/drinks-database-plan.md`): JPR_003, 020, 028, 057, 061, 120, 127, 138, 140, 160.
- Found 2026-12-26: JPR_062 Tuborg Strong can (shows Tuborg Gold) and JPR_095 Hercules rum (the label says "fine whisky").

**Used, but worth a check by the owner**

- JPR_014 Officer's Choice Classic: the label says "Rare". JPR_031 After Dark: the label says "Blue".
- JPR_086 Old Monk Gold Reserve: the label says 12 years, our name says 7.
- JPR_036, 058, 059 carry the small star mark of an AI image tool, and several others look AI-redrawn (for example JPR_072, "Haywards 5000 Imported"). Small label text may be wrong.
- Rights: the pictures show brands' labels. The user approved using them on 2026-12-26; there is no written permission from the brands on file.

**To add or replace one:** save a 300×400 WebP under the pack's id and add the id to `pictures.json`.

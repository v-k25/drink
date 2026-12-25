"""Turn the owner's drinks spreadsheet into SQL for the catalogue tables.

    python scripts/catalogue-import.py drinks.xlsx > catalogue.sql

Get the xlsx from Google Sheets with File > Download. The SQL is one transaction and safe to run again: it adds new
rows, updates changed ones, and switches off (never deletes) products that have left the sheet.
Needs openpyxl. Nothing here connects to the database.
"""
import re
import sys

from openpyxl import load_workbook

# Known slips in the sheet, corrected on the way in. Delete a line once the sheet itself is fixed.
FIXES = {
    "JPR_016": {"Variant / Expression": "Superior Grain Whisky Blend"},  # Indian whisky, not Scotch
    "JPR_017": {"Variant / Expression": "Rare Premium Blended Whisky"},  # Indian whisky, not Scotch
    "JPR_065": {"Pack Type": "Bottle"},  # swapped with JPR_066
    "JPR_066": {"Pack Type": "Can"},
    "JPR_146": {"Parent Company": "Third Eye Distillery"},
    "JPR_147": {"Parent Company": "Third Eye Distillery"},
    "JPR_148": {"Parent Company": "Third Eye Distillery"},
    "JPR_155": {"Variant / Expression": "Saffron Lager"},  # from the label; the sheet repeats the brand
}
# The same drink in a second pack: listed under the first row's name.
SAME_DRINK = {"JPR_054": "JPR_053", "JPR_060": "JPR_059", "JPR_062": "JPR_061", "JPR_066": "JPR_065", "JPR_069": "JPR_068"}
# Pictures on each other's row, and pictures of a different product or pack (left empty).
SWAPPED_PICTURES = [("JPR_017", "JPR_018"), ("JPR_065", "JPR_066")]
WRONG_PICTURES = ["JPR_003", "JPR_020", "JPR_028", "JPR_057", "JPR_061", "JPR_120", "JPR_127", "JPR_138", "JPR_140", "JPR_160"]

PACKS = {"Bottle": "bottle", "Pint Bottle": "pint", "Can": "can"}
SHEET, HEADER_ROW = "jaipur_alcohol_master", 7


def quote(value):
    return "null" if value is None else "'" + str(value).replace("'", "''") + "'"


def slug(name):
    return re.sub(r"[^a-z]+", "-", name.lower()).strip("-")


def paise(rupees):
    return round(float(rupees) * 100)


def values(rows):
    return ",\n  ".join("(" + ", ".join(str(cell) for cell in row) + ")" for row in rows)


def read(path):
    book = load_workbook(path, read_only=True, data_only=True)
    lines = book[SHEET].iter_rows(min_row=HEADER_ROW, values_only=True)
    header = [str(cell).strip() if cell else "" for cell in next(lines)]
    rows = {}
    for line in lines:
        row = {key: cell.strip() if isinstance(cell, str) else cell for key, cell in zip(header, line) if key}
        sku = row.get("Product ID")
        if not sku:
            continue
        if sku in rows:
            sys.exit(f"{sku} is in the sheet twice")
        rows[sku] = row
    for sku, fix in FIXES.items():
        if sku in rows:
            rows[sku].update(fix)
    for a, b in SWAPPED_PICTURES:
        if a in rows and b in rows:
            rows[a]["CDN Image URL"], rows[b]["CDN Image URL"] = rows[b]["CDN Image URL"], rows[a]["CDN Image URL"]
    for sku in WRONG_PICTURES:
        if sku in rows:
            rows[sku]["CDN Image URL"] = None
    needed = ["Brand Name", "Variant / Expression", "Category", "Pack Type", "Quantity (ml)", "Min Price (₹)", "Max Price (₹)",
              "Alcohol %", "Taste Profile", "Sensory Keyword", "Parent Company", "Availability in Jaipur"]
    problems = [f"{sku}: {key} is empty" for sku, row in rows.items() for key in needed if row.get(key) in (None, "")]
    if problems:
        sys.exit("\n".join(problems))
    flavours = [line[:2] for line in book["sensory_keyword_dictionary"].iter_rows(min_row=6, values_only=True) if line and line[0]]
    return rows, flavours


def sql(rows, flavours):
    drink = {sku: rows[SAME_DRINK.get(sku, sku)] for sku in rows}
    companies = {row["Brand Name"]: row["Parent Company"] for row in rows.values()}
    yield "begin;"
    yield f"insert into public.companies (name) values\n  {values([quote(name)] for name in sorted(set(companies.values())))}\non conflict (name) do nothing;"
    yield (f"insert into public.brands (name, company_id)\nselect v.brand, c.id from (values\n  {values([quote(b), quote(c)] for b, c in sorted(companies.items()))}\n"
           ") v (brand, company) join public.companies c on c.name = v.company\non conflict (name) do update set company_id = excluded.company_id;")
    yield f"insert into public.drink_categories (slug, name) values\n  {values([quote(slug(c)), quote(c)] for c in sorted({row['Category'] for row in rows.values()}))}\non conflict (slug) do nothing;"
    yield (f"insert into public.flavours (slug, name, description) values\n  {values([quote(slug(name)), quote(name), quote(text)] for name, text in flavours)}\n"
           "on conflict (slug) do update set description = excluded.description;")
    products = [[quote(r["Brand Name"]), quote(r["Variant / Expression"]), quote(slug(r["Category"])), quote(slug(r["Sensory Keyword"])),
                 quote(r["Taste Profile"].lower()), f"{r['Alcohol %'] * 100:.1f}"] for sku, r in rows.items() if sku not in SAME_DRINK]
    yield (f"insert into public.products (brand_id, name, category_slug, flavour_slug, taste, abv_percent)\nselect b.id, v.name, v.category, v.flavour, v.taste, v.abv from (values\n  {values(products)}\n"
           ") v (brand, name, category, flavour, taste, abv) join public.brands b on b.name = v.brand\n"
           "on conflict (brand_id, name) do update set category_slug = excluded.category_slug, flavour_slug = excluded.flavour_slug, taste = excluded.taste, abv_percent = excluded.abv_percent;")
    packs = [[quote(sku), quote(drink[sku]["Brand Name"]), quote(drink[sku]["Variant / Expression"]), quote(PACKS[r["Pack Type"]]), int(r["Quantity (ml)"]),
              paise(r["Min Price (₹)"]), paise(r["Max Price (₹)"]), quote(r["Availability in Jaipur"]), quote(r["CDN Image URL"])] for sku, r in rows.items()]
    yield (f"insert into public.product_packs (sku, product_id, pack_type, size_ml, price_min_paise, price_max_paise, availability, image_source_url)\n"
           f"select v.sku, p.id, v.pack, v.ml, v.low, v.high, v.availability, v.picture from (values\n  {values(packs)}\n"
           ") v (sku, brand, name, pack, ml, low, high, availability, picture)\n"
           "join public.brands b on b.name = v.brand join public.products p on p.brand_id = b.id and p.name = v.name\n"
           "on conflict (sku) do update set product_id = excluded.product_id, pack_type = excluded.pack_type, size_ml = excluded.size_ml, price_min_paise = excluded.price_min_paise,\n"
           "  price_max_paise = excluded.price_max_paise, availability = excluded.availability, image_source_url = excluded.image_source_url, is_active = true;")
    yield f"update public.product_packs set is_active = false\nwhere is_active and sku <> all (array[{', '.join(quote(sku) for sku in rows)}]);"
    # A renamed drink leaves its old row without packs.
    yield "delete from public.products p where not exists (select from public.product_packs k where k.product_id = p.id);"
    # Stop, and undo everything, if any pack in the sheet did not make it in.
    yield (f"do $$ begin\n  if (select count(*) from public.product_packs where is_active) <> {len(rows)} then\n"
           f"    raise exception 'expected {len(rows)} active packs';\n  end if;\nend $$;")
    yield "commit;"


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    sys.stdout.reconfigure(encoding="utf-8", newline="\n")
    print("\n\n".join(sql(*read(sys.argv[1]))))

-- The catalogue view also returns each drink's taste (light, mild, crisp, smooth, bold or strong), which the
-- products table already holds from the owner's sheet. No data changes.
-- New columns go last, so the site version already running keeps working.
create or replace view public.catalogue with (security_invoker = true) as
  select k.sku as id, c.name as category,
         case when p.name = b.name then b.name else b.name || ' ' || p.name end as name,
         b.name as brand, k.size_ml, k.price_paise,
         p.flavour_slug as flavour, p.abv_percent as abv, p.taste
  from public.product_packs k
  join public.products p on p.id = k.product_id
  join public.brands b on b.id = p.brand_id
  join public.drink_categories c on c.slug = p.category_slug
  where k.is_active;

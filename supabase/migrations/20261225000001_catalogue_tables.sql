-- Drinks catalogue: the bottles behind Find a Drink and Party Planner. Replaces planner_products.
--
-- companies -> brands -> products (the drink) -> product_packs (what a shop sells: size, pack, price).
-- The app reads one thing, the catalogue view, on the server with the secret key (server/catalogue.ts).
-- Money is whole paise. price_paise is the midpoint of the range and is calculated, so it can't drift.
-- Design notes: docs/architecture.md. Data: 20261225000002_catalogue_data.sql.

create table public.companies (
  id   smallint generated always as identity primary key,
  name text not null unique check (name = btrim(name) and name <> '')
);

create table public.brands (
  id         smallint generated always as identity primary key,
  name       text not null unique check (name = btrim(name) and name <> ''),
  company_id smallint not null references public.companies (id)
);

create table public.drink_categories (
  slug text primary key check (slug ~ '^[a-z]+(-[a-z]+)*$'),
  name text not null unique
);

create table public.flavours (
  slug        text primary key check (slug ~ '^[a-z]+(-[a-z]+)*$'),
  name        text not null unique,
  description text not null
);

create table public.products (
  id            integer generated always as identity primary key,
  brand_id      smallint not null references public.brands (id),
  name          text not null check (name = btrim(name) and name <> ''),
  category_slug text not null references public.drink_categories (slug),
  flavour_slug  text not null references public.flavours (slug),
  taste         text not null check (taste in ('light','mild','crisp','smooth','bold','strong')),
  abv_percent   numeric(4,1) not null check (abv_percent > 0 and abv_percent <= 75),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (brand_id, name)
);

create table public.product_packs (
  sku              text primary key check (sku ~ '^JPR_[0-9]{3,}$'),
  product_id       integer not null references public.products (id) on delete cascade,
  pack_type        text not null check (pack_type in ('bottle','pint','can')),
  size_ml          integer not null check (size_ml between 50 and 5000),
  price_min_paise  integer not null check (price_min_paise > 0),
  price_max_paise  integer not null,
  price_paise      integer generated always as ((price_min_paise + price_max_paise) / 2) stored,
  availability     text not null,
  image_source_url text check (image_source_url ~ '^https://'),
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (price_max_paise >= price_min_paise),
  unique (product_id, pack_type, size_ml)
);

create index brands_company_id_idx      on public.brands (company_id);
create index products_category_slug_idx on public.products (category_slug);
create index products_flavour_slug_idx  on public.products (flavour_slug);

create trigger products_set_updated_at      before update on public.products      for each row execute function public.set_updated_at();
create trigger product_packs_set_updated_at before update on public.product_packs for each row execute function public.set_updated_at();

create view public.catalogue with (security_invoker = true) as
  select k.sku as id, c.name as category,
         case when p.name = b.name then b.name else b.name || ' ' || p.name end as name,
         b.name as brand, k.size_ml, k.price_paise
  from public.product_packs k
  join public.products p on p.id = k.product_id
  join public.brands b on b.id = p.brand_id
  join public.drink_categories c on c.slug = p.category_slug
  where k.is_active;

-- Server only: no access for the public roles.
do $$ declare t text; begin
  foreach t in array array['companies','brands','drink_categories','flavours','products','product_packs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated, service_role', t);
    execute format('grant select on public.%I to service_role', t);
    -- service_role skips RLS; the policy records who is meant to read the table.
    execute format('create policy %I on public.%I for select to service_role using (true)', t || '_server_read', t);
  end loop; end $$;
revoke all on public.catalogue from anon, authenticated, service_role;
grant select on public.catalogue to service_role;
-- Supabase grants client roles access to new sequences by default.
revoke all on sequence public.companies_id_seq, public.brands_id_seq, public.products_id_seq from anon, authenticated, service_role;

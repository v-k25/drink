-- Reviews of bottles, cocktails and mocktails (asked for by the user, 2026-12-29).
-- Signed-in people write them, one per drink. Each waits as 'pending' until it is approved in Supabase Studio
-- (Table Editor > reviews > status). Only approved ones are public, and never with the writer's id.
create table public.reviews (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  bottle_id   text references public.product_packs (sku) on delete cascade,
  recipe_id   text references public.drinks (id) on delete cascade,
  rating      smallint not null check (rating between 1 and 5),
  comment     text check (char_length(comment) <= 500 and btrim(comment) <> ''),
  name        text not null check (char_length(name) <= 40 and btrim(name) <> ''),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (num_nonnulls(bottle_id, recipe_id) = 1),
  unique (user_id, bottle_id),
  unique (user_id, recipe_id)
);
create index reviews_bottle_id_idx on public.reviews (bottle_id);
create index reviews_recipe_id_idx on public.reviews (recipe_id);

-- An edit goes back to be approved, or an approved review could be rewritten into anything.
create function public.reviews_recheck() returns trigger language plpgsql set search_path to '' as $$
begin
  if (new.rating, new.comment, new.name) is distinct from (old.rating, old.comment, old.name) and new.status = old.status then
    new.status := 'pending';
  end if;
  return new;
end;
$$;
revoke all on function public.reviews_recheck() from public, anon, authenticated;
create trigger reviews_recheck before update on public.reviews for each row execute function public.reviews_recheck();
create trigger reviews_set_updated_at before update on public.reviews for each row execute function public.set_updated_at();

alter table public.reviews enable row level security;
create policy reviews_public_read on public.reviews for select to anon using (status = 'approved');
create policy reviews_own_read on public.reviews for select to authenticated using ((select auth.uid()) = user_id);
create policy reviews_own_insert on public.reviews for insert to authenticated with check ((select auth.uid()) = user_id);
create policy reviews_own_update on public.reviews for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy reviews_own_delete on public.reviews for delete to authenticated using ((select auth.uid()) = user_id);

-- By column, so nobody can set or read more than the form needs: the writer and the status are never theirs to choose.
revoke all on public.reviews from anon, authenticated;
grant select (id, bottle_id, recipe_id, rating, comment, name, created_at) on public.reviews to anon;
grant select (id, bottle_id, recipe_id, rating, comment, name, status, created_at, updated_at) on public.reviews to authenticated;
grant insert (bottle_id, recipe_id, rating, comment, name) on public.reviews to authenticated;
grant update (rating, comment, name) on public.reviews to authenticated;
grant delete on public.reviews to authenticated;

comment on table public.reviews is
  'Reviews of bottles and recipes. The site shows only status = approved. Set status to approved or rejected here.';

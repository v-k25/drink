-- Least-privilege access, and the fixes for the Supabase advisor findings of 2026-12-25.

-- profiles: signed-in users only, and auth.uid() is worked out once per query, not once per row.
drop policy profiles_own_select on public.profiles;
drop policy profiles_own_insert on public.profiles;
drop policy profiles_own_update on public.profiles;
create policy profiles_own_select on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy profiles_own_insert on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);
create policy profiles_own_update on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- waitlist_subscribers: only the site's own form (server/waitlist.ts, public key) may add a row, and only a consented one.
drop policy waitlist_insert on public.waitlist_subscribers;
create policy waitlist_insert on public.waitlist_subscribers for insert to anon
  with check (source = 'early-access' and consent_version is not null and unsubscribed_at is null);
revoke insert on public.waitlist_subscribers from authenticated;
alter table public.waitlist_subscribers
  add constraint waitlist_subscribers_email_length_check check (char_length(email::text) <= 254);

-- drinks: the only foreign key without an index.
create index drinks_zero_proof_alt_id_idx on public.drinks (zero_proof_alt_id);

-- Supabase gives the public roles full rights on every new table, sequence and function. Grant on purpose instead.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;

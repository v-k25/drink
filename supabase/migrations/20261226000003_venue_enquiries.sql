-- Partnership enquiries from the form on /venues (approved by the user, 2026-12-26). Same rules as waitlist_subscribers:
-- the site can add a row and nothing else. Read them in Supabase Studio.
create table public.venue_enquiries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  venue_name text not null check (char_length(btrim(venue_name)) between 1 and 120),
  area text not null check (char_length(btrim(area)) between 1 and 80),
  contact_name text not null check (char_length(btrim(contact_name)) between 1 and 120),
  phone text not null check (phone ~ '^\+?[0-9]{10,15}$'),
  note text check (char_length(note) between 1 and 500),
  consent_version text not null check (consent_version ~ '^venue-v[0-9]+$')
);

alter table public.venue_enquiries enable row level security;
create policy venue_enquiries_insert on public.venue_enquiries for insert to anon
  with check (consent_version is not null);

-- Only the form's own columns, so a visitor can't set the id or the date.
revoke all on public.venue_enquiries from anon, authenticated;
grant insert (venue_name, area, contact_name, phone, note, consent_version) on public.venue_enquiries to anon;

comment on table public.venue_enquiries is
  'Partnership enquiries from /venues. Insert-only from the site. Holds names and phone numbers: delete a row when someone asks.';
comment on column public.venue_enquiries.consent_version is
  'Version of the consent line shown on the form, e.g. venue-v1. created_at records when.';

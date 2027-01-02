-- Deploy the server writers first. Clients must pass through the form actions.
-- Service_role bypasses RLS, so restrict its SQL privileges to the submitted columns.
alter table public.venue_enquiries enable row level security;
alter table public.waitlist_subscribers enable row level security;
drop policy if exists venue_enquiries_insert on public.venue_enquiries;
drop policy if exists waitlist_insert on public.waitlist_subscribers;

-- Table-wide REVOKE also removes column grants, including the old venue insert grant.
revoke all privileges on table public.venue_enquiries, public.waitlist_subscribers
  from public, anon, authenticated, service_role;

grant insert (venue_name, area, contact_name, phone, note, consent_version)
  on public.venue_enquiries to service_role;
grant insert (email, source, cta_source, interests, preference, consent_version)
  on public.waitlist_subscribers to service_role;

-- The old insert policy checked source and consent. Enforce both even with BYPASSRLS.
-- Only check new server inserts so staff can still unsubscribe legacy rows in Studio.
create function public.check_waitlist_submission() returns trigger
  language plpgsql security invoker set search_path = ''
as $$
begin
  if new.source is distinct from 'early-access'
     or nullif(btrim(new.consent_version), '') is null
     or cardinality(new.interests) = 0 then
    raise exception 'Invalid waitlist submission' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function public.check_waitlist_submission() from public, anon, authenticated, service_role;
create trigger check_waitlist_submission before insert on public.waitlist_subscribers
  for each row when (current_user = 'service_role')
  execute function public.check_waitlist_submission();

comment on table public.waitlist_subscribers is
  'Email capture via server actions only. Manage subscriptions in Studio.';

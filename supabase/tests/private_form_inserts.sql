-- Run with psql as the owner on a disposable migrated database only.
-- Fixtures and assertions are rolled back together.
begin;
do $$
declare
  actor text;
  form_table regclass;
  operation text;
begin
  foreach form_table in array array['public.venue_enquiries'::regclass, 'public.waitlist_subscribers'::regclass] loop
    if not (select relrowsecurity from pg_class where oid = form_table) then
      raise exception 'RLS disabled on %', form_table;
    end if;
    foreach actor in array array['anon','authenticated','service_role'] loop
      foreach operation in array array['SELECT','INSERT','UPDATE','REFERENCES'] loop
        if actor = 'service_role' and operation = 'INSERT' then continue; end if;
        if has_any_column_privilege(actor, form_table, operation) then
          raise exception 'Unexpected % access for % on %', operation, actor, form_table;
        end if;
      end loop;
      if has_table_privilege(actor, form_table, 'DELETE, TRUNCATE, TRIGGER') then
        raise exception 'Unexpected table privileges for % on %', actor, form_table;
      end if;
    end loop;
    if has_column_privilege('service_role', form_table, 'id', 'INSERT') then
      raise exception 'Server can override generated IDs';
    end if;
  end loop;
end $$;

set local role service_role;
insert into public.venue_enquiries (venue_name, area, contact_name, phone, note, consent_version)
  values ('Fixture', 'Test', 'Fixture', '+919999999999', null, 'venue-v1');
insert into public.waitlist_subscribers (email, source, cta_source, interests, preference, consent_version)
  values ('fixture@example.invalid', 'early-access', 'homepage', array['jaipur'], 'both', 'early-access-v1');

do $$
begin
  begin
    insert into public.waitlist_subscribers (email, source, interests, consent_version)
      values ('FIXTURE@example.invalid', 'early-access', array['jaipur'], 'early-access-v1');
    raise exception 'Case-insensitive duplicate accepted';
  exception when unique_violation then null;
  end;
  begin
    insert into public.waitlist_subscribers (email, source, interests) values ('missing@example.invalid', 'early-access', array['jaipur']);
    raise exception 'Missing consent accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.waitlist_subscribers (email, interests, consent_version)
      values ('default@example.invalid', array['jaipur'], 'early-access-v1');
    raise exception 'Legacy source accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.waitlist_subscribers (email, source, consent_version)
      values ('empty@example.invalid', 'early-access', 'early-access-v1');
    raise exception 'Empty interests accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.venue_enquiries (venue_name, area, contact_name, phone)
      values ('Fixture', 'Test', 'Fixture', '+919999999999');
    raise exception 'Missing venue consent accepted';
  exception when not_null_violation then null;
  end;
  begin
    insert into public.waitlist_subscribers (email, unsubscribed_at) values ('blocked@example.invalid', now());
    raise exception 'Subscription control fields writable';
  exception when insufficient_privilege then null;
  end;
end $$;
rollback;

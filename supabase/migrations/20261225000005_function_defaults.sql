-- Postgres lets everyone run a new function unless told otherwise, which undoes the function rule in
-- 20261225000003_access_hardening.sql. This default can only be changed for all schemas at once.
alter default privileges for role postgres revoke execute on functions from public;

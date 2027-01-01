create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create role authenticator login password 'pw' noinherit; grant anon, authenticated, service_role to authenticator;
create schema auth; grant usage on schema auth, public to anon, authenticated, service_role;
create table auth.users(id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select (current_setting('request.jwt.claims',true)::json->>'sub')::uuid $$;
-- Supabase's generous defaults, so the schema's own revokes are really tested
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
create publication supabase_realtime;
insert into auth.users(id,email) values ('00000000-0000-4000-8000-000000000001','staff@example.com'),('00000000-0000-4000-8000-000000000002','outsider@example.com');

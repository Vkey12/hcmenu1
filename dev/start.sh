#!/usr/bin/env bash
# Runs the whole thing on this computer with a throwaway database. Needs Docker and Node. Ctrl+C stops it.
cd "$(dirname "$0")" || exit 1
stop(){ [ -n "$S" ] && kill "$S" 2>/dev/null; docker rm -f hc-dev-db hc-dev-rest >/dev/null 2>&1; }
stop; trap stop EXIT; trap 'exit 0' INT TERM
echo "Starting..."
docker run -d --name hc-dev-db -e POSTGRES_PASSWORD=pw -p 127.0.0.1:4311:3000 postgres:16-alpine >/dev/null || exit 1
Q="docker exec -i hc-dev-db psql -qh 127.0.0.1 -U postgres -v ON_ERROR_STOP=1"
for i in $(seq 60); do $Q -c 'select 1' >/dev/null 2>&1 && break; sleep .5; done
$Q < supabase-stand-in.sql 2>/dev/null && $Q -1 < ../supabase/schema.sql &&
$Q -c "insert into staff select id,'Amina' from auth.users where email='staff@example.com'" || { echo "Database setup failed"; exit 1; }
docker run -d --name hc-dev-rest --network container:hc-dev-db -e PGRST_DB_URI=postgres://authenticator:pw@localhost:5432/postgres \
  -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon -e PGRST_JWT_SECRET=local-test-secret-local-test-secret-1234 postgrest/postgrest:v12.2.3 >/dev/null || exit 1
for i in $(seq 40); do curl -sf -o /dev/null http://127.0.0.1:4311/ && break; sleep .5; done
node serve.js & S=$!
sleep 1; kill -0 "$S" 2>/dev/null || { echo "Could not start the website"; exit 1; }
echo; echo "Staff board:  http://localhost:4310/staff.html"
echo "  sign in:    staff@example.com  /  test-pass-1"
echo "Plain menu:   http://localhost:4310/"
echo; $Q -Atc "select name||':  http://localhost:4310/?g='||code from gazebos order by id"
echo; echo "Press Ctrl+C to stop. Test orders are then wiped."
wait "$S"

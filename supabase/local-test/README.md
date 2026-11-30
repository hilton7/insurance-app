# Local test kit (for developers)

These scripts test Stage 1 against a real Supabase login service (GoTrue) and a real
PostgreSQL database on your own machine, with no Supabase account needed.

- `server.js` stands in for Supabase's gateway on port 54321. It forwards `/auth/v1/*`
  to GoTrue on port 9999 and answers the few `/rest/v1/*` calls the app makes by running
  them in PostgreSQL **as the logged-in user**, so the row-level security rules in
  `../setup.sql` are really applied. It is a test helper, not a copy of PostgREST.
- `api-test.mjs` checks sign-up, ID-number login, car privacy between customers and the
  whole forgot-password flow (31 checks).
- `api-test-stage2.mjs` checks prices, orders, test payments, documents, plate lookup and
  the public QR check, including who can see what.
- `e2e.js` (Stage 1) and `e2e-stage2.js` (Stage 2) click through the app in a browser at
  phone size and PC size.

## Running it

1. Start PostgreSQL on port 54322 with a database `app`, and create Supabase's roles
   (`anon`, `authenticated`, `service_role`, `supabase_auth_admin`) and the `auth` and
   `extensions` schemas.
2. Build GoTrue from https://github.com/supabase/auth (`go build`) and start it against
   that database with `GOTRUE_MAILER_AUTOCONFIRM=true` and
   `GOTRUE_JWT_SECRET=super-secret-jwt-token-with-at-least-32-characters-long`.
   It creates the `auth` tables itself.
3. `psql -f ../setup.sql`
4. `npm i pg @supabase/supabase-js playwright`, then `node server.js &`
5. `node server.js anon > anon.txt` (prints a key for the app), then `node api-test.mjs` and `node api-test-stage2.mjs`
6. For the browser test, start the app with
   `EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 EXPO_PUBLIC_SUPABASE_KEY=$(cat anon.txt) npx expo start --web`
   and run `node e2e.js` and `node e2e-stage2.js`.

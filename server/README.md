# Giggle API

The API runs on Node 24 with Fastify. Supabase Auth verifies user sessions, Postgres stores application data, and AWS S3 stores profile media. GET /v1/catalog serves uploaded 4:5 image cards using private signed S3 URLs. Legacy rows without an asset remain archived to preserve old references. Their reactions do not affect the current feed or matching.

## Try two accounts locally

Run these commands from the repository root in separate terminals.

```sh
npm ci --prefix server
npm --prefix server run local
```

```sh
npm ci
EXPO_PUBLIC_API_URL=http://127.0.0.1:4000 EXPO_PUBLIC_SANDBOX=true npx expo start --web --localhost --port 8111
```

Open http://localhost:8111 in two tabs. Pick Alice and Bob. The sandbox has no live uploads. Use the linked development API and phone test accounts for the full feed. Use Carol for a blind date with either account. The two-minute search queue needs two people who have never matched. Both must request a reveal.

The sandbox binds to loopback, accepts only three test identities and uses in-memory PGlite with the same migration and routes. It loses data on restart. Do not expose it to a network or use personal data. The hosted entrypoint has no test authentication path.

## This workspace

The Supabase CLI is linked to Giggle (`ktzwmimqmrirwrtlolwd`, ap-south-1). Migration 202612190001 is applied. The local API uses the giggle_api login with TLS certificate verification. The ignored server/.local directory contains the CA certificate and a separate administrator password for migrations. Keep this directory private and back up the administrator credential in a password manager. Do not copy it to the runtime. The database URL references a local certificate path, which must be updated if you move the checkout. Use a separate migration connection for schema changes.

## Hosted configuration

1. Choose a Supabase project with email/password authentication enabled. Run the SQL in [the migration](../supabase/migrations/202612190001_giggle.sql) once with the project database owner or run `npm --prefix server run migrate` with the migration connection configured. Keep the giggle schema private. The tables have RLS enabled and no browser policies.
2. For runtime access, create a dedicated non-owner Postgres login with a generated password in the secret manager. Give it usage on schema giggle and its sequences, and select/insert/update/delete on the app tables. Create policies for that role only as below. Do not grant it to anon, authenticated or authenticator. The API checks membership and authorizes operations, so only the trusted server may use that login.
3. For this workspace the giggle-media stack already provides the private bucket in ap-south-1. Its initial web origin is http://localhost:8081. The bucket name is in the ignored server/.env and the stack outputs. Update WebOrigin for production. Run `npm --prefix server run check-media` to test a short-lived random object, including unsigned denial, signed retrieval and cleanup. For another environment, use a private S3 bucket or review [the CloudFormation template](../infra/media.yaml) before deployment. The template retains the bucket on deletion, requires an exact web origin, and outputs a managed policy to attach to the API runtime role. Use the AWS credential provider chain. No AWS credentials belong in the app.
4. If server/.env does not exist, copy server/.env.example to server/.env. Preserve any configured bucket and region. Use the same Supabase URL and publishable key as the client, the runtime database URL with certificate validation, bucket and region. Set WEB_ORIGINS to comma-separated exact web origins. Use the direct or session pooler URL with the correct CA. Supply a trusted CA through NODE_EXTRA_CA_CERTS where required.
5. Run `npm --prefix server start`. For a container, build from the repository root with `docker build -f server/Dockerfile -t giggle-api .`. Inject secrets at runtime, expose the API through HTTPS and use GET /health for liveness. Schedule `npm --prefix server run prune` daily to remove unattached media older than 24 hours.
6. Copy the root .env.example to .env. Set EXPO_PUBLIC_API_URL to the API origin without /v1, plus the Supabase URL and publishable key. Leave EXPO_PUBLIC_SANDBOX unset. Restart Expo with `npx expo start --clear`. Use a reachable HTTPS origin for phones. Only publishable client configuration belongs in EXPO_PUBLIC variables.

Apply this after creating the dedicated login giggle_api in the target database.

```sql
grant usage on schema giggle to giggle_api;
grant usage on all sequences in schema giggle to giggle_api;
grant update(tags,removed,edits) on giggle.memes to giggle_api;
drop policy if exists manage_upload on giggle.memes;
create policy manage_upload on giggle.memes for update to giggle_api using(asset is not null) with check(asset is not null);
grant select on giggle.memes to giggle_api;
grant insert(caption,punchline,tags,prop,asset,digest,published) on giggle.memes to giggle_api;
drop policy if exists upload_card on giggle.memes;
create policy upload_card on giggle.memes for insert to giggle_api with check(asset is not null);
drop policy if exists catalog_read on giggle.memes;
create policy catalog_read on giggle.memes for select to giggle_api using(true);
do $$
declare t text;
begin
  foreach t in array array['profiles','media','reactions','rooms','messages','safety'] loop
    execute format('grant select, insert, update, delete on giggle.%I to giggle_api', t);
    execute format('create policy api_access on giggle.%I for all to giggle_api using (true) with check (true)', t);
  end loop;
end $$;
```

## API surface

All /v1 routes require a Supabase access token in the Authorization Bearer header. JSON fields and limits are in [validation.js](src/validation.js). The first GET /v1/state returns a null profile for new accounts.

| Method | Path under /v1 | Operation |
| --- | --- | --- |
| GET | /state | Profile, preferences, reactions, recent messages, room-scoped match identities and search status |
| PUT | /profile | Replace profile and attach owned media IDs |
| PATCH | /settings | Update preferences, notifications, activity or discovery |
| POST | /media/photo or /media/voice | Upload binary application/octet-stream up to 8 MiB and return a media ID |
| POST | /reactions | Record a like or skip. Rank eligible profiles using likes and skips |
| DELETE | /reactions/latest | Undo the last reaction, retaining rooms with messages or safety records |
| POST or DELETE | /blind | Join or cancel a blind search |
| POST | /rooms/:id/messages | Send text, a liked meme, or a profile reply |
| POST | /rooms/:id/read | Mark incoming messages read |
| POST | /rooms/:id/reveal | Record the caller’s consent for this blind date |
| POST | /rooms/:id/safety | Block, unblock, or file a report |
| DELETE | /rooms/:id | End the room |

## Verification and remaining work

Run `npm --prefix server test` for HTTP and SQL tests. Hosted Auth, IAM, bucket CORS, production TLS and delivery must be verified against the selected cloud targets before release.

The current client polls every four seconds in the foreground, displays the newest 100 messages per conversation and keeps login tokens in memory. Reloading requires sign-in. Match compatibility uses the intersection divided by the union of liked memes. Age and visibility are enforced. Distance is saved but not enforced because the prototype has no verified coordinates. There are no push notifications, typing broadcasts, background workers or moderation dashboard. Reports are stored for review. Age is self-declared.

Before public use, add abuse handling, account deletion and retention workflows, and media scanning/transcoding. Upload checks cover size, file signatures and ownership, not decoded audio duration or image metadata. Files remain private, but previously issued read URLs may work for up to five minutes after access changes. The 40-object account cap includes pending uploads until cleanup. Run a single instance for the in-process rate limiter or add a shared limiter.

## Humour compatibility

Each swipe contributes to two category totals. The [shared scorer](../utils/compatibility.ts) compares signed preferences across all categories, discounts negative preferences and pulls sparse evidence toward 50%. This percentage describes similarity, not a predicted probability. Regular matches require two likes each, at least one mutually positive category and 65% similarity. A new swipe selects the highest scoring eligible candidate. Blind searches rank queued users without a minimum. Existing conversations keep their room as scores change. Run the API with Node 24 from a checkout containing the shared utils directory.

## Stream Chat

Use a dedicated Stream Chat app. Keep authentication and permissions enabled. For the messaging channel type grant members read, typing and read-event access only. Restrict channel creation, membership changes, message writes and deletion to the server. Disable public user lookup and link previews. Keep the secret in server/.env only. Set STREAM_API_KEY and STREAM_API_SECRET together and restart the API. Leave both unset for database-only chat.

POST /v1/rooms/:id/stream checks membership, blocks and room status before provisioning the private channel and issuing a renewable 15-minute token. The Expo client watches the open room and refreshes Giggle history on incoming messages. Regular accounts use pseudonyms and blind dates get separate per-room aliases. Additional aliases can count toward Stream usage. The API sends new message text, optional meme ID and reply kind to Stream. It retains full history and reply assets in Giggle. No historical backfill. Closing or blocking a room requests deletion of its Stream copy. Stream delivery and deletion are best effort. Check server warnings and reconcile failed deletions before production.

## Phone sign-in

New users start with Full name. Returning users choose Log in. Use a country code and digits. For local testing only, set NODE_ENV=development and GIGGLE_TEST_PHONE_SECRET to a stable random value in server/.env. The API displays the random six-digit test code to the requester. It expires after five minutes, five attempts, a resend or successful use. Anyone with a test number can sign in as that test user. Use fictitious numbers on a trusted network only. Keep this mode away from real users and private data.

Test accounts use separate synthetic Supabase email credentials derived on the server. Keep the test secret private and stable. Existing email profiles are never claimed using a phone number. For production leave the test secret unset, configure Supabase phone authentication and SMS delivery, and use HTTPS. Production does not issue development codes.

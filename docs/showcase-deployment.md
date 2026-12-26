# Showcase deployment (Vercel + Railway)

This is the deployment path for the showcase: a Vercel static frontend, a
persistent Railway Go service running the API and its background Sepolia
indexer, and a Railway PostgreSQL 16 database. It uses the verified Sepolia
multisig deployment already read by the dashboard. It does not deploy a
contract and does not use a real-funds wallet.

The older Render + Neon staging environment and its rollback notes remain in
[docs/deployment.md](deployment.md).

## What is in the repository

| Path | Role |
| --- | --- |
| `vercel.json` | Builds `frontend/` from the repository root, publishes `frontend/dist`, rewrites every path to `index.html` for client-side routes, and sets the same security headers as `render.yaml` |
| `package.json` | Pins the project root to Node 24 for Vercel through `engines.node` |
| `railway.json` | Builds the root `Dockerfile` with the Dockerfile builder and gates deploys on `/health/ready` |
| `Dockerfile` | Builds the API and migration binaries from `backend/`; its default command is `/usr/local/bin/start`, copied from `backend/scripts/docker-start.sh` |
| `backend/scripts/docker-start.sh` | Runs `migrate up` and then `exec`s the API; migrations are on unless `RUN_MIGRATIONS=off` |

The API reads the platform port from `PORT` when `ADDR` is unset and listens on
`:PORT`, which accepts connections on all interfaces. The background indexer
starts inside the same process when `EVM_RPC_URL` is set. Deploying it as a
persistent Railway service keeps both the API and the indexer running; do not
deploy the API as a serverless function.

## Environment variables

Never commit values for `DATABASE_URL`, `EVM_RPC_URL`, or any credential.

| Variable | Service | Value |
| --- | --- | --- |
| `DATABASE_URL` | Railway API | Reference the Railway PostgreSQL service: `${{Postgres.DATABASE_URL}}` |
| `CORS_ALLOWED_ORIGINS` | Railway API | The final Vercel production origin, exactly, with no trailing slash |
| `EVM_RPC_URL` | Railway API | An HTTPS Sepolia RPC endpoint; indexing is disabled when empty |
| `LOG_LEVEL` | Railway API | `info` |
| `PORT` | Railway API | Injected by Railway; do not set it |
| `ADDR` | Railway API | Leave unset; setting it overrides Railway's `PORT` |
| `RUN_MIGRATIONS` | Railway API | Leave unset (or `on`). The start script migrates when unset; `off` is the only opt-out |
| `VITE_API_BASE_URL` | Vercel frontend | `https://<railway-api-domain>/api/v1`, using the HTTPS Railway domain |

`VITE_API_BASE_URL` is compiled into the browser bundle and is public by
definition. It must use HTTPS in production, must contain no credentials, and
its origin must match an entry in `CORS_ALLOWED_ORIGINS`. The frontend validates
the value's shape at build time (absolute URL, no embedded credentials); the API
refuses to start with a CORS origin that is not HTTPS outside loopback, so the
two values must be set to match by hand at deploy time. Local development does
not need either value: Vite proxies `/api` to `http://localhost:8080`, so local
calls are same-origin.

## Railway (API, indexer and database)

1. Create a Railway project and add a PostgreSQL service. Name it `Postgres`
   so `${{Postgres.DATABASE_URL}}` resolves in step 3. Select PostgreSQL 16,
   matching `docker-compose.yml` and the CI database.
2. Add a service from this GitHub repository, using the showcase branch while
   the PR is open. Railway reads `railway.json` and builds the root
   `Dockerfile`. Do not set a custom start command: the image's `CMD` runs the
   migrate-then-serve script. After the PR merges, change both the API and
   frontend services' source branch to `main`; otherwise deploys stop when the
   showcase branch is deleted.
3. In the API service's Variables, set `DATABASE_URL` to
   `${{Postgres.DATABASE_URL}}`, set `CORS_ALLOWED_ORIGINS` to the Vercel
   production origin, set `EVM_RPC_URL` to a Sepolia HTTPS RPC endpoint, and set
   `LOG_LEVEL=info`. Leave `PORT`, `ADDR`, and `RUN_MIGRATIONS` unset.
4. Under Settings > Networking, generate a public HTTPS domain for the API and
   point it at the port the API listens on (`:PORT`, exposed as 8080 in the
   `Dockerfile`). Railway injects `PORT`; the Go server binds `:PORT` and
   answers on it.
5. Deploy. The container runs migrations, starts the API and the indexer if
   `EVM_RPC_URL` is set, and becomes healthy when `/health/ready` returns 200
   and the database answers.

Verify from a terminal:

```sh
curl -fsS https://<railway-api-domain>/health/live
curl -fsS https://<railway-api-domain>/health/ready
```

Both return `{"status":"ok"}`. `/health/live` only proves the process is up;
`/health/ready` proves the database is reachable.

## Vercel (frontend)

1. Import the same repository into Vercel. Leave Root Directory empty (the
   repository root), so the root `vercel.json` and `package.json` are used.
   The configuration sets the framework to Other, installs with
   `cd frontend && npm ci`, builds with `cd frontend && npm run build`, and
   publishes `frontend/dist`.
2. Set `VITE_API_BASE_URL` for the Production environment to
   `https://<railway-api-domain>/api/v1`.
3. Deploy. Note the final production origin, for example
   `https://<project>.vercel.app`.
4. Set Railway's `CORS_ALLOWED_ORIGINS` to that exact origin and redeploy the
   API. Until the two match, the browser blocks every cross-origin request.
5. Open a deep link such as `/contracts` in a fresh browser and refresh it;
   the Vercel rewrite must serve the app instead of a 404.

Preview deployments get their own hostnames and are not in the production CORS
allowlist. Test the production URL, or add a specific preview origin to
`CORS_ALLOWED_ORIGINS` only for a deliberate test. Local origins such as
`http://localhost:4173` belong in local runs only (for example when rehearsing
the smoke script), not in the production allowlist.

## End-to-end check

Run the repository smoke walk against the two deployed origins:

```sh
scripts/smoke/deployment-smoke.sh \
  https://<project>.vercel.app \
  https://<railway-api-domain>
```

It checks the frontend, a deep-link refresh, liveness, readiness, the CORS
allowlist, registration and login, the profile, chains, wallets, tracked
contracts and paginated events. It sends no transaction and needs no funded
key. It leaves one test account, wallet and tracked contract behind, and the
auth rate limit means a second run in quick succession can answer 429.

Then exercise the browser-wallet flows on Sepolia with a testnet-only wallet:

1. Register and sign in, and create a wallet and a tracked multisig contract.
2. Connect the browser wallet on Sepolia (chain ID 11155111); the dashboard
   shows the "Ethereum Sepolia" badge and the testnet funds warning on every
   route.
3. Read the live multisig summary, submit a proposal, confirm it, revoke your
   own confirmation, and execute a threshold-approved proposal.
4. Check each transaction's receipt and refresh the indexed events page.

The contract address and explorer link are shown in the footer and come from
`frontend/src/provider/multisig.ts`:

- Contract: `0x5B324F41E5889cf94CbA8e909089683a1a97c318`
- Explorer: `https://sepolia.etherscan.io/address/0x5B324F41E5889cf94CbA8e909089683a1a97c318`

## Operational notes

- The Railway service is single-instance and persistent, so the indexer keeps
  its checkpoint in PostgreSQL and resumes after a restart. Migrations are
  forward-only in production and additive; `migrate down` is for local work
  only.
- The first deploy of a fresh database runs all migrations inside
  `docker-start.sh` before the API listens; a failed migration exits non-zero
  and Railway does not promote the deploy, so existing healthy deployments keep
  serving.
- The API logs a CORS origin count, never origins, connection strings, session
  tokens or authorization headers. Do not enable debug logging in production.
- Multisig writes are limited to the verified Sepolia deployment and reject
  other chain IDs. Never use a real-funds wallet or key.

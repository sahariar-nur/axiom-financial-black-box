# Public setup

The public [Decision Lab](https://sahariar-nur.github.io/axiom-financial-black-box/) also runs locally at `/demo` without credentials. Only the Next.js version can read an optional synthetic ledger. This requires two IDs for a seeded synthetic workspace. The protected Next.js workspace requires PostgreSQL and an Auth0 Regular Web Application you control. The repository includes no credentials or shared database.

## Prerequisites

- Node.js 24 or newer
- npm using the committed `package-lock.json`
- Rust stable toolchain with `rustfmt` for contract checks
- PostgreSQL 15 or newer, with a database and least-privilege application/migration roles you control
- An Auth0 Regular Web Application you control, with callback, logout, and web-origin URLs set to the local app

## Application setup

```powershell
npm ci
Copy-Item .env.example .env.local
```

Replace runtime placeholders in .env.local and remove the migration URL entry from that file. Next.js loads this file. The standalone migration command reads the shell environment, so set DATABASE_MIGRATION_URL in the migration shell separately and remove it before starting the web process.

- `DATABASE_URL`: runtime connection string for the restricted application role.
- `DATABASE_MIGRATION_URL`: migration connection string for the migration role.
- `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `AUTH0_CLIENT_SECRET`, and `AUTH0_SECRET`: values from your own Auth0 application. Never commit them.
- `APP_BASE_URL`: normally `http://localhost:3000` for local development.
- Stellar variables: leave live submission disabled unless you independently control an approved Testnet secure-store identity. AXIOM does not require a wallet or payment provider for ordinary website checks.

### PostgreSQL bootstrap

Use a PostgreSQL administrator connection to create a fresh database and the migration login. The migration role needs `CREATEROLE` because migration `0001` creates the owner and application roles if they do not exist. Replace the local password and keep it outside source control:

```sql
CREATE DATABASE axiom;
CREATE ROLE axiom_migrator LOGIN CREATEROLE PASSWORD 'change-this-locally';
GRANT CONNECT, CREATE ON DATABASE axiom TO axiom_migrator;

\connect axiom
GRANT USAGE, CREATE ON SCHEMA public TO axiom_migrator;
```

Set `DATABASE_MIGRATION_URL` to the `axiom_migrator` connection string and run `npm run db:migrate`. Migration `0001` creates `axiom_owner` and `axiom_app`, and later migrations run under `axiom_owner`. Create the restricted runtime login after migrations:

```sql
CREATE ROLE axiom_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD 'change-this-locally';
GRANT axiom_app TO axiom_runtime;
GRANT CONNECT ON DATABASE axiom TO axiom_runtime;
```

Set `DATABASE_URL` to the `axiom_runtime` connection string. Do not use the migration role in the running web process.

With migrations applied and only runtime settings available to Next.js, start the website:

```powershell
npm run dev
```

Open `http://localhost:3000`. The protected workspace requires a valid Auth0 session mapped to an active AXIOM identity and workspace membership. The public overview and design-system routes do not require a database or Auth0 session. The local clone has no seed data or Auth0 tenant. A judge who does not supply those external resources can use the Decision Lab and run the local verifier and tests. There is no anonymous dashboard mode or shared Auditor credential.

## Optional AI Proposal Studio

Skip this section for the public walkthrough, manual simulations and automated tests. Studio requires the Next.js server, migrations through 0016, an Auth0 session mapped to an enabled local user and a browser origin matching `APP_BASE_URL`.

1. Confirm in your provider console that the selected account and model are free with billing disabled. If you cannot confirm this, leave Studio off. AXIOM cannot determine billing status from a key.
2. Inject **one** key through a server-only secret store. Never use a `NEXT_PUBLIC_` variable or put a key in a browser, command, screenshot or commit.
3. Set the following server values for Groq and restart Next.js. The example assumes you supplied `GROQ_API_KEY` separately.

```dotenv
AXIOM_AI_ENABLED=true
AXIOM_AI_FREE_TIER_CONFIRMED=true
AXIOM_AI_DISABLED=false
AXIOM_AI_PROVIDER=groq
GROQ_MODEL=openai/gpt-oss-20b
AXIOM_AI_CLIENT_PER_MINUTE=5
AXIOM_AI_USER_PER_DAY=20
AXIOM_AI_GLOBAL_PER_DAY=100
AXIOM_AI_MAX_INPUT_CHARS=1000
AXIOM_AI_MAX_OUTPUT_TOKENS=512
AXIOM_AI_TIMEOUT_MS=15000
```

For Gemini, replace the provider and model lines with `AXIOM_AI_PROVIDER=gemini` and `GEMINI_MODEL=gemini-3.1-flash-lite`. Supply only `GEMINI_API_KEY`. The example keeps a 100-request daily cap for either provider. [Server limits](../src/server/ai/config.ts) can be lowered to positive integers. They cannot guarantee zero charges. To stop inference, set `AXIOM_AI_DISABLED=true` and restart.

Use only fictional examples such as **Purchase software licenses for $3,800**. The server sends the normalized instruction to the selected provider and checks the returned fields against the [supported inputs](../src/shared/studio.ts). Expect 380000 USD minor units, provider, model and latency. A failed request can consume quota. There is no automatic provider switch. Manual simulation remains available. Automated tests use provider doubles. A separate local smoke test used real Groq responses with a disposable database and Auth0 SDK test sessions. Gemini model availability was checked without generating a response.

## Verification

```powershell
npm test
npm run lint
npm run typecheck
npm run build
cargo fmt --all -- --check
cargo test --workspace --locked
```

The confirmed Stellar Testnet transaction can be checked read-only using the links in the README. Proof-bundle verification requires a locally exported bundle and does not upload it anywhere:

```powershell
npm run proof:verify-chain -- C:\path\to\axiom-proof.json
```

The bundle contains private salt and snapshot material. Keep it local. AXIOM records decisions and commitments without executing payments.

For integration tests only, run `npm run db:verify-postgres` against a disposable PostgreSQL 18 cluster on loopback. Set `AXIOM_VERIFY_PG_PORT` if it uses a port other than 5432. The verifier prompts for the local postgres password or accepts `AXIOM_VERIFY_PG_PASSWORD` in an isolated test process. It creates temporary databases and roles and can leave cluster-level migration roles behind. Never use a shared cluster.

## Run the agent example

Use a disposable, synthetic workspace. The example sends a real proposal through the scoped bearer API. It cannot approve a decision or sign a transaction.

1. Complete the protected setup above. As Admin, create an active agent and issue an expiring credential. Supply its one-time value through a process-only secret manager or a hidden prompt. Never paste it into a command, source file, browser or chat.
2. For the lab scenario, allow USD purchases up to 500000 minor units with review starting at 300000. Use a separate Operator and Auditor membership to inspect the result.
3. With the local server running, run the following in PowerShell 7. The client uses loopback and rejects redirects. Set `AXIOM_LOCAL_PORT` if needed.

```powershell
$key = [guid]::NewGuid().ToString()
$env:AXIOM_AGENT_TOKEN = Read-Host "Scoped local agent credential" -MaskInput
try {
  npm run agent:propose -- $key
  npm run agent:propose -- $key
} finally {
  Remove-Item Env:AXIOM_AGENT_TOKEN
}
```

The second submission should replay the first decision ID within the 24-hour idempotency window. In the dashboard, evaluate the 380000 minor-unit purchase as Operator. Only an Operator can authorize the review. Inspect it as Auditor and revoke the temporary credential as Admin. No AI provider is involved.

For a self-contained test without an Auth0 session, `npm run db:verify-postgres` uses ephemeral identities with the real handler, credential hashing, role lookup, policy engine, RLS, ledger, commitment repository and independent verifier. This tests the authorization path downstream of session validation.

## Public Decision Lab

Open `/demo` locally without configuring credentials. The overview and four inspection tools run in the browser. The Next.js page can also read the configured synthetic ledger. To package only the public component, use `node scripts/build-public-lab.mjs` from a clean checkout and serve `out/` on localhost or HTTPS for Web Crypto. GitHub Pages hosts only that static artifact with its Git revision. No protected API, session, database or signer is deployed there.

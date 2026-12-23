# Public setup

AXIOM is a browser website with a same-origin Next.js backend. A reproducible local run needs the developer's own PostgreSQL instance and Auth0 Regular Web Application configuration. The repository does not contain credentials, a shared database, or a credentials-manager dependency.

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

Set the placeholder values in your local environment only:

- `DATABASE_URL`: runtime connection string for the restricted application role.
- `DATABASE_MIGRATION_URL`: migration connection string for the migration role.
- `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `AUTH0_CLIENT_SECRET`, and `AUTH0_SECRET`: values from your own Auth0 application. Never commit them.
- `APP_BASE_URL`: normally `http://localhost:3000` for local development.
- Stellar variables: leave live submission disabled unless you independently control an approved Testnet secure-store identity. AXIOM does not require a wallet or payment provider for ordinary website checks.

Apply migrations with your own configured migration connection, then start the website:

```powershell
npm run db:migrate
npm run dev
```

Open `http://localhost:3000`. The protected workspace requires a valid Auth0 session mapped to an active AXIOM identity and workspace membership. The public landing and design-system routes do not require a database or Auth0 session.

## Verification

```powershell
npm test
npm run lint
npm run typecheck
npm run build
cargo fmt --manifest-path contracts/commitment-anchor/Cargo.toml -- --check
cargo test --workspace --locked
```

The confirmed Stellar Testnet transaction can be checked read-only using the links in the README. Proof-bundle verification requires a locally exported bundle and does not upload it anywhere:

```powershell
npm run proof:verify-chain -- C:\path\to\axiom-proof.json
```

The bundle contains private salt and snapshot material. Keep it local. AXIOM records decisions and commitments; it does not execute payments.

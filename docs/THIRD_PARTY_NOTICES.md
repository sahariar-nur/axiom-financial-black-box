# Third-party notices

AXIOM does not vendor npm packages, Rust registry source, fonts, images, or copied third-party application code. Dependencies are resolved from the lockfiles during installation, and their own license and notice files remain authoritative in the installed package or Cargo registry.

## Direct npm dependencies

The package-lock metadata lists these direct packages and licenses:

| Package | Version | License metadata |
|---|---:|---|
| `@auth0/nextjs-auth0` | 4.35.0 | MIT |
| `@stellar/stellar-sdk` | 17.5.0 | Apache-2.0 |
| `next` | 16.5.3 | MIT |
| `pg` | 8.23.1 | MIT |
| `react` / `react-dom` | 19.3.1 | MIT |
| `server-only` | 0.0.1 | MIT |
| `@electric-sql/pglite` | 0.6.3 | Apache-2.0 |
| `@next/eslint-plugin-next` | 16.5.3 | MIT |
| `eslint` | 10.17.0 | MIT |
| `tsx` | 4.23.16 | MIT |
| `typescript` | 5.9.3 | Apache-2.0 |
| `typescript-eslint` | 8.76.0 | MIT |

The lockfile also records transitive expressions including 0BSD, BSD-2-Clause, BSD-3-Clause, ISC, LGPL-3.0-or-later, BlueOak-1.0.0, CC-BY-4.0, and combined Apache/MIT/LGPL expressions. They are not redistributed in this repository.

## Rust contract

The first-party contract crate declares Apache-2.0 in `Cargo.toml`. Its `soroban-sdk = 30.1.0` dependency is resolved through `Cargo.lock`; the Cargo registry's license and notice files apply to that dependency and its transitive crates.

## First-party project license

This checkout has no Git history or contribution records that establish ownership of every first-party file. No root project license is added by this release gate. Do not describe the complete repository as Apache-2.0 licensed until the owner confirms provenance and approves a root license. This notice does not grant reuse rights to AXIOM source.

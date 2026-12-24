> **Current-status pointer — 2026-12-24.** The verifier implementation and its local acceptance remain current. Any dated blocked/unverified findings in this document describe earlier checkpoints; the authoritative project-wide status and hosted-deployment boundary are in [MASTER_PROJECT_AUDIT.md](MASTER_PROJECT_AUDIT.md).

# AXIOM Independent Proof Verifier

## Status

Implemented locally and ready for independent review. The verifier is offline, read-only, and separate from the production commitment implementation.

## Architecture

- Module: `src/server/crypto/independent-proof-verifier.ts`
- CLI: `npm run proof:verify -- <proof-bundle.json>`
- Tests: `src/server/crypto/independent-proof-verifier.test.ts`
- No database access
- No network access
- No persistence
- No Stellar submission
- No Auth0 dependency

The module independently implements:

- Strict JSON parsing with duplicate-field rejection
- Bounded input sizes
- Protocol metadata validation
- Snapshot schema validation
- RFC 8785-compatible canonical serialization for the permitted JSON values
- 32-byte base64url salt validation
- Domain-separated SHA-256 recomputation
- Constant-time commitment comparison
- Explicit structural and cryptographic result states

The module does not import the production commitment-generation or commitment-verification module. A source-level regression test checks this separation.

## Result semantics

- `verified`: structure, canonical representation, and commitment recomputation passed. Chain evidence remains unavailable.
- `invalid`: supported structure was parsed but canonical or commitment evidence disagreed.
- `incomplete`: required historical snapshot structure is absent or unsupported.
- `unsupported_version`: protocol or record version is not supported.
- `malformed`: JSON, encoding, size, duplicate-field, or schema validation failed.
- `unavailable`: the CLI could not read the requested file.

Every result includes reason codes and a chain-unavailable explanation. No result claims that the original decision or evidence was truthful.

## CLI behavior

The CLI reads one local file, emits a JSON result, and never prints the bundle, salt, canonical record, or credentials. Exit code 0 is reserved for the cryptographic `verified` result. All other results exit nonzero.

## Independent assurance limits

The verifier is a separate implementation, but this phase does not constitute a formal cryptographic audit. The v1 bundle lacks authoritative Stellar transaction and event evidence. Live chain verification remains a separate approved operation. Independent code review is recommended before treating this verifier as an acceptance gate.

## 2026-12-21 — Targeted remediation

The independent verifier now applies the approved production-compatible snapshot constraints without importing production verification code. It validates positive minor-unit amounts with the existing 38-digit bound, approved currencies and action categories, policy criteria and limit comparisons, evidence kinds and reference limits, metadata keys and primitive values, authorization state/amount consistency, known event types, and semantically valid UTC timestamps.

Canonicalization and validation now enforce `MAX_CANONICAL_DEPTH = 32` before recursive descent. Existing byte and direct-key limits remain unchanged. Excessive nesting fails closed.

Regression coverage includes self-consistent malformed bundles for invalid amounts, unsupported currency/category, impossible timestamps, invalid metadata, evidence, policy criteria, authorization values, and excessive nesting. The complete production-compatible v1 vector remains independently established and valid; the earlier abbreviated synthetic vector is retained as an explicitly rejected incomplete vector. The original independent review is preserved in `INDEPENDENT_PROOF_VERIFIER_REVIEW.md`; this section records the remediation and does not represent a second independent review.

## 2026-12-21 — Final compatibility remediation

The verifier now rejects noncanonical persisted text instead of normalizing supplied proof material before commitment checking. Request purposes, evidence labels, policy names, and human authorization reasons must equal their production NFC-plus-trim representation; evidence reference keys must equal their production trim-only representation. Evidence and historical event snapshots also enforce the migration-compatible invariants: exactly one user or agent attribution and no duplicate identifiers within the exported snapshot.

Focused self-consistent bundles cover whitespace and decomposed-Unicode normalization, null or duplicate evidence creators and IDs, null or duplicate history actors and IDs, and valid user and agent attribution alternatives. The v1 format, production commitment generation, offline behavior, and prior review documents were preserved. This remediation is ready for a separate final independent review.

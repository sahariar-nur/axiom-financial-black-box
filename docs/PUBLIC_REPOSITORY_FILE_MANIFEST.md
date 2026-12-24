# Public repository file manifest

**Gate date:** 2026-12-24

This is the exact source manifest intended for the first public repository. It excludes local credentials, internal agent instructions, machine/operator wrappers, historical internal reports, build output, dependency caches, and generated analysis. No root project license is added because first-party ownership is not established in this checkout.

## Included tree

```text
.env.example
.github/workflows/ci.yml
.gitignore
Cargo.lock
Cargo.toml
contracts/commitment-anchor/Cargo.toml
contracts/commitment-anchor/src/lib.rs
contracts/commitment-anchor/test_snapshots/test/anchors_once_and_exposes_record.1.json
contracts/commitment-anchor/test_snapshots/test/rejects_zero_unsupported_and_duplicate.1.json
contracts/human-approval-gate/Cargo.toml
contracts/human-approval-gate/src/lib.rs
contracts/human-approval-gate/test_snapshots/test/missing_auth_is_rejected_by_host.1.json
contracts/human-approval-gate/test_snapshots/test/rejects_duplicate_requests_and_terminal_replay.1.json
contracts/human-approval-gate/test_snapshots/test/requires_distinct_roles_and_authenticates_each_transition.1.json
db/migrations/0001_workspace_security.sql
db/migrations/0002_runtime_least_privilege.sql
db/migrations/0003_identity_api_audit.sql
db/migrations/0004_agents_workspace_management.sql
db/migrations/0005_decision_ledger.sql
db/migrations/0006_agent_authentication_policy_integrity.sql
db/migrations/0007_commitments_crash_safe_outbox.sql
db/migrations/0008_stellar_testnet_anchor_verification.sql
db/migrations/0009_workspace_context_required.sql
db/migrations/0010_one_time_outbox_recovery.sql
db/migrations/0011_restore_outbox_recovery_audit_action.sql
db/migrations/0012_bounded_second_outbox_recovery.sql
db/migrations/0013_reconcile_recovery_generation.sql
db/migrations/0014_allow_pending_anchor_reconciliation.sql
db/migrations/0015_allow_processing_confirmation.sql
db/migrations/0016_shared_rate_limits.sql
docs/ARCHITECTURE.md
docs/AXIOM_DEMO_EVIDENCE_2026-12-23.md
docs/DATA_MODEL.md
docs/DECISIONS.md
docs/DESIGN_SYSTEM.md
docs/FINAL_JUDGE_READINESS_REPORT.md
docs/INDEPENDENT_PROOF_VERIFIER_FINAL_REVIEW.md
docs/INDEPENDENT_PROOF_VERIFIER.md
docs/MARKET_VALIDATION.md
docs/MVP_SPEC.md
docs/PROOF_BUNDLE_FORMAT.md
docs/PUBLIC_REPOSITORY_FILE_MANIFEST.md
docs/PUBLIC_SETUP.md
docs/SECURITY_ARCHITECTURE.md
docs/SECURITY_CHECKLIST.md
docs/STELLAR_TESTNET_CONTRACT_DEPLOYMENT.md
docs/SUBMISSION_PERIOD_PROVENANCE.md
docs/THIRD_PARTY_NOTICES.md
docs/THREAT_MODEL.md
docs/TRUST_AND_COMPLIANCE.md
eslint.config.mjs
next-env.d.ts
next.config.ts
package-lock.json
package.json
README.md
scripts/verify-chain-proof.ts
scripts/verify-postgres.ts
scripts/verify-proof-bundle.ts
src/app/api/v1/agent/decisions/route.ts
src/app/api/v1/me/route.ts
src/app/api/v1/workspaces/[workspaceId]/agents/[agentId]/credentials/[credentialId]/revoke/route.ts
src/app/api/v1/workspaces/[workspaceId]/agents/[agentId]/credentials/[credentialId]/rotate/route.ts
src/app/api/v1/workspaces/[workspaceId]/agents/[agentId]/credentials/route.ts
src/app/api/v1/workspaces/[workspaceId]/agents/[agentId]/route.ts
src/app/api/v1/workspaces/[workspaceId]/agents/route.ts
src/app/api/v1/workspaces/[workspaceId]/audit-preview/route.ts
src/app/api/v1/workspaces/[workspaceId]/decisions/[decisionId]/authorization/route.ts
src/app/api/v1/workspaces/[workspaceId]/decisions/[decisionId]/commitment/route.ts
src/app/api/v1/workspaces/[workspaceId]/decisions/[decisionId]/evaluate/route.ts
src/app/api/v1/workspaces/[workspaceId]/decisions/[decisionId]/proof/route.ts
src/app/api/v1/workspaces/[workspaceId]/decisions/[decisionId]/replay/route.ts
src/app/api/v1/workspaces/[workspaceId]/decisions/[decisionId]/route.ts
src/app/api/v1/workspaces/[workspaceId]/decisions/route.ts
src/app/api/v1/workspaces/[workspaceId]/decisions/simulate/route.ts
src/app/api/v1/workspaces/[workspaceId]/members/route.ts
src/app/api/v1/workspaces/[workspaceId]/outbox/[outboxId]/reconcile/route.ts
src/app/api/v1/workspaces/[workspaceId]/outbox/[outboxId]/recover/route.ts
src/app/api/v1/workspaces/[workspaceId]/outbox/[outboxId]/route.ts
src/app/api/v1/workspaces/[workspaceId]/outbox/process/route.ts
src/app/api/v1/workspaces/[workspaceId]/outbox/route.ts
src/app/api/v1/workspaces/[workspaceId]/policy/route.ts
src/app/api/v1/workspaces/[workspaceId]/security/route.ts
src/app/api/v1/workspaces/[workspaceId]/settings/route.ts
src/app/api/v1/workspaces/[workspaceId]/summary/route.ts
src/app/api/v1/workspaces/route.ts
src/app/dashboard/page.tsx
src/app/dashboard/workspaces/[workspaceId]/agents/[agentId]/page.tsx
src/app/dashboard/workspaces/[workspaceId]/agents/new/page.tsx
src/app/dashboard/workspaces/[workspaceId]/agents/page.tsx
src/app/dashboard/workspaces/[workspaceId]/decisions/[decisionId]/page.tsx
src/app/dashboard/workspaces/[workspaceId]/decisions/new/page.tsx
src/app/dashboard/workspaces/[workspaceId]/decisions/page.tsx
src/app/dashboard/workspaces/[workspaceId]/decisions/simulate/page.tsx
src/app/dashboard/workspaces/[workspaceId]/page.tsx
src/app/dashboard/workspaces/[workspaceId]/policy/page.tsx
src/app/dashboard/workspaces/[workspaceId]/security/page.tsx
src/app/design-system/page.tsx
src/app/globals.css
src/app/layout.tsx
src/app/page.tsx
src/components/brand.tsx
src/components/decision-ledger.tsx
src/components/icons.tsx
src/components/motion-controller.tsx
src/components/security-center.tsx
src/components/signature-orbit.tsx
src/components/site-header.tsx
src/components/ui.tsx
src/components/workspace-management.tsx
src/proxy.ts
src/server/api/handlers.test.ts
src/server/api/handlers.ts
src/server/api/runtime.ts
src/server/auth/agent-credential.test.ts
src/server/auth/agent-credential.ts
src/server/auth/auth0-config.test.ts
src/server/auth/auth0-config.ts
src/server/auth/auth0-sdk.test.ts
src/server/auth/auth0-session-verifier.test.ts
src/server/auth/auth0-session-verifier.ts
src/server/auth/auth0.ts
src/server/auth/authorize.test.ts
src/server/auth/authorize.ts
src/server/auth/principal.ts
src/server/auth/request-authorization.test.ts
src/server/auth/request-authorization.ts
src/server/crypto/commitment-protocol.test.ts
src/server/crypto/commitment-protocol.ts
src/server/crypto/independent-proof-verifier.test.ts
src/server/crypto/independent-proof-verifier.ts
src/server/db/commitment-repository.test.ts
src/server/db/historical-replay.test.ts
src/server/db/migrate.test.ts
src/server/db/migrate.ts
src/server/db/outbox-recovery.test.ts
src/server/db/outbox-recovery.ts
src/server/db/policy-evaluator.test.ts
src/server/db/policy-simulation.test.ts
src/server/db/pool.ts
src/server/db/postgres-agent-credential-repository.ts
src/server/db/postgres-commitment-repository.ts
src/server/db/postgres-decision-ledger-repository.ts
src/server/db/postgres-identity-repository.ts
src/server/db/postgres-outbox-worker.test.ts
src/server/db/postgres-outbox-worker.ts
src/server/db/postgres-rate-limiter.ts
src/server/db/postgres-verifier.test.ts
src/server/db/postgres-workspace-repository.test.ts
src/server/db/postgres-workspace-repository.ts
src/server/db/rls.test.ts
src/server/db/workspace-transaction.ts
src/server/env.test.ts
src/server/env.ts
src/server/security/security-center.test.ts
src/server/security/security-center.ts
src/server/security/security-headers.test.ts
src/server/security/security-headers.ts
src/server/stellar/testnet-anchor.test.ts
src/server/stellar/testnet-anchor.ts
tsconfig.json
```

## Inclusion decisions

| Path group | Decision | Reason |
|---|---|---|
| `src/`, `db/migrations/`, `contracts/`, contract snapshots | Keep public | First-party application, database, and reproducible contract source/tests required to build and inspect AXIOM. |
| `scripts/verify-chain-proof.ts`, `scripts/verify-proof-bundle.ts`, `scripts/verify-postgres.ts` | Keep public | Generic verification tools; no signing secret or machine credential is embedded. |
| `package.json`, `package-lock.json`, `Cargo.toml`, `Cargo.lock`, Next/TypeScript/ESLint config, `.env.example` | Keep public | Reproducible dependency and build inputs; `.env.example` contains placeholders only. |
| `README.md`, selected `docs/` files, `.github/workflows/ci.yml` | Keep public | Judge-facing setup, architecture, security, proof, market, chain, and CI documentation. Internal cleanup history is excluded. |
| `AGENTS.md`, `CODEX_RULES.md` | Keep local only / exclude | Internal agent and coding instructions; not required by the application build. |
| `scripts/bootstrap-first-admin.ps1`, `local-runtime.ps1`, migration/provision wrappers, `inspect-*` | Keep local only / exclude | Windows Credential Manager, fixed PostgreSQL paths, demo identifiers, or operator-specific runtime behavior. |
| `docs/AUTH0_SETUP.md`, local runtime/readiness reports, phase/audit/reconciliation/preflight reports, `TESTING_AND_VERIFICATION.md` | Keep local only / exclude | Contain provider identifiers, absolute machine paths, internal operational history, stale gate snapshots, or protected-runtime details. |
| `docs/REPOSITORY_CLEANUP_REPORT.md` | Keep local only / exclude | Internal cleanup history contains stale pre-Git and local-wrapper references; it is not required for public build or judging. |
| `node_modules/`, `.next/`, `target/`, `graphify-out/`, `tsconfig.tsbuildinfo`, env files, logs, databases, key/cert files | Exclude from Git | Generated, cached, local-only, or sensitive artifacts; covered by `.gitignore`. |

## License/provenance decision

No root `LICENSE` is included. The contract crate declares Apache-2.0, but this checkout has no Git history or contribution records establishing ownership of every first-party file. See `docs/THIRD_PARTY_NOTICES.md`; dependency notices remain governed by their package and Cargo metadata.

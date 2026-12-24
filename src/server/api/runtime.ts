import "server-only";
import { getAuth0Client } from "../auth/auth0";
import { readAuth0Config } from "../auth/auth0-config";
import { Auth0SessionIdentityVerifier } from "../auth/auth0-session-verifier";
import { PostgresIdentityRepository } from "../db/postgres-identity-repository";
import { PostgresWorkspaceRepository } from "../db/postgres-workspace-repository";
import { PostgresDecisionLedgerRepository } from "../db/postgres-decision-ledger-repository";
import { createApiHandlers } from "./handlers";
import { PostgresAgentCredentialRepository } from "../db/postgres-agent-credential-repository";
import { PostgresCommitmentRepository } from "../db/postgres-commitment-repository";
import { AnchorOutboxWorker } from "../db/postgres-outbox-worker";
import { StellarTestnetAnchorAdapter } from "../stellar/testnet-anchor";
import { PostgresRateLimiter } from "../db/postgres-rate-limiter";

export function getApiHandlers() {
  const config = readAuth0Config();
  const repository = new PostgresIdentityRepository();
  const identityVerifier = new Auth0SessionIdentityVerifier(getAuth0Client(), repository, `https://${config.domain}/`);
  const decisionLedgerRepository = new PostgresDecisionLedgerRepository();
  const commitmentRepository = new PostgresCommitmentRepository();
  return createApiHandlers({
    identityVerifier,
    memberships: repository,
    workspaceRepository: new PostgresWorkspaceRepository(),
    decisionLedgerRepository,
    agentSubmissionRepository: decisionLedgerRepository,
    agentCredentialRepository: new PostgresAgentCredentialRepository(),
    commitmentRepository,
    anchorWorker: new AnchorOutboxWorker(commitmentRepository, new StellarTestnetAnchorAdapter()),
    rateLimiter: new PostgresRateLimiter(),
    appOrigin: config.appBaseUrl,
  });
}

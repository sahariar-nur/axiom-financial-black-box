SET ROLE axiom_owner;

ALTER TABLE axiom.audit_events DROP CONSTRAINT audit_events_action_check;
ALTER TABLE axiom.audit_events ADD CONSTRAINT audit_events_action_check
  CHECK (action IN (
    'workspace.name.updated',
    'agent.registered', 'agent.details.updated', 'agent.status.changed',
    'agent.credential.issued', 'agent.credential.revoked', 'agent.credential.rotated',
    'policy.version.activated', 'policy.deactivated', 'commitment.created',
    'anchor.submitted', 'anchor.submission_unknown', 'anchor.verified', 'anchor.verification_unavailable', 'anchor.failed',
    'anchor.recovery.authorized'
  ));

ALTER TABLE axiom.anchor_outbox_attempts
  DROP CONSTRAINT anchor_outbox_attempts_outcome_check;
ALTER TABLE axiom.anchor_outbox_attempts ADD CONSTRAINT anchor_outbox_attempts_outcome_check
  CHECK (outcome IN ('claimed','retryable_failure','terminal_failure','submitted','submission_unknown','pending','confirmed','verification_unavailable','lease_recovered','recovery_authorized'));

CREATE OR REPLACE FUNCTION axiom.guard_outbox_transition() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF ROW(NEW.id, NEW.workspace_id, NEW.commitment_id, NEW.idempotency_key, NEW.created_at, NEW.network)
     IS DISTINCT FROM ROW(OLD.id, OLD.workspace_id, OLD.commitment_id, OLD.idempotency_key, OLD.created_at, OLD.network) THEN
    RAISE EXCEPTION 'outbox identity fields are immutable' USING ERRCODE = '42501';
  END IF;
  IF OLD.expected_contract_id IS NOT NULL AND NEW.expected_contract_id IS DISTINCT FROM OLD.expected_contract_id THEN
    RAISE EXCEPTION 'expected contract cannot change after it is recorded' USING ERRCODE = '42501';
  END IF;
  IF NEW.attempt_count < OLD.attempt_count THEN
    RAISE EXCEPTION 'outbox attempt count cannot decrease' USING ERRCODE = '23514';
  END IF;
  IF NEW.state IS DISTINCT FROM OLD.state AND NOT (
    (OLD.state = 'queued' AND NEW.state = 'processing') OR
    (OLD.state = 'processing' AND NEW.state IN ('queued','submitted','submission_unknown','pending','failed','verification_unavailable')) OR
    (OLD.state = 'submitted' AND NEW.state IN ('pending','confirmed','submission_unknown','verification_unavailable')) OR
    (OLD.state = 'submission_unknown' AND NEW.state IN ('processing','submitted','pending','confirmed','failed','verification_unavailable')) OR
    (OLD.state = 'pending' AND NEW.state IN ('pending','confirmed','submission_unknown','verification_unavailable')) OR
    (OLD.state = 'verification_unavailable' AND NEW.state = 'queued') OR
    (OLD.state = 'failed' AND NEW.state = 'queued'
      AND current_setting('axiom.outbox_recovery', true) = 'authorized-v1'
      AND OLD.id = '72e4196c-c193-4190-986f-0d24b416f9c7'::uuid
      AND OLD.attempt_count = 1
      AND OLD.external_transaction_id = 'b5c45c41444fab0986383d72213d948938bfd16a0e8a6af1dc1ae152a905c0e6'
      AND NEW.attempt_count = OLD.attempt_count
      AND NEW.external_transaction_id IS NOT DISTINCT FROM OLD.external_transaction_id)
  ) THEN
    RAISE EXCEPTION 'invalid outbox state transition' USING ERRCODE = '23514';
  END IF;
  IF NEW.state = 'processing' AND (NEW.lease_owner IS NULL OR NEW.lease_expires_at IS NULL) THEN
    RAISE EXCEPTION 'processing outbox job requires a lease' USING ERRCODE = '23514';
  END IF;
  IF NEW.state = 'queued' AND NEW.next_attempt_at IS NULL THEN
    RAISE EXCEPTION 'queued outbox job requires a next attempt time' USING ERRCODE = '23514';
  END IF;
  IF NEW.state = 'submission_unknown' AND NOT NEW.reconciliation_required THEN
    RAISE EXCEPTION 'unknown submission requires reconciliation' USING ERRCODE = '23514';
  END IF;
  IF NEW.state IN ('submitted','pending') AND NEW.external_transaction_id IS NULL THEN
    RAISE EXCEPTION 'submitted or pending outbox job requires an external transaction identifier' USING ERRCODE = '23514';
  END IF;
  IF NEW.state = 'confirmed' AND (
    NEW.external_transaction_id IS NULL OR NEW.confirmed_at IS NULL OR NEW.verified_at IS NULL
    OR NEW.verified_contract_id IS NULL OR NEW.verified_event IS NULL OR NEW.last_verification_result IS NULL
  ) THEN
    RAISE EXCEPTION 'confirmed outbox job requires verified transaction and event evidence' USING ERRCODE = '23514';
  END IF;
  IF NEW.state IN ('queued','failed','submitted','submission_unknown','pending','confirmed','verification_unavailable')
     AND (NEW.lease_owner IS NOT NULL OR NEW.lease_expires_at IS NOT NULL) THEN
    RAISE EXCEPTION 'non-processing outbox job cannot retain a lease' USING ERRCODE = '23514';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP POLICY audit_events_operator_status_insert ON axiom.audit_events;
CREATE POLICY audit_events_operator_status_insert ON axiom.audit_events FOR INSERT TO axiom_app
  WITH CHECK (
    workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND actor_user_id = axiom.current_user_id()
    AND (
      (action IN ('agent.status.changed', 'commitment.created', 'anchor.submitted', 'anchor.submission_unknown', 'anchor.verified', 'anchor.verification_unavailable', 'anchor.failed')
        AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = audit_events.workspace_id
          AND m.user_id = axiom.current_user_id() AND m.role = 'operator' AND m.revoked_at IS NULL))
      OR
      (action = 'anchor.recovery.authorized'
        AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = audit_events.workspace_id
          AND m.user_id = axiom.current_user_id() AND m.role = 'admin' AND m.revoked_at IS NULL))
    )
  );

RESET ROLE;

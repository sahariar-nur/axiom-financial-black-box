SET ROLE axiom_owner;

ALTER TABLE axiom.audit_events DROP CONSTRAINT audit_events_action_check;
ALTER TABLE axiom.audit_events ADD CONSTRAINT audit_events_action_check
  CHECK (action IN (
    'workspace.name.updated',
    'agent.registered', 'agent.details.updated', 'agent.status.changed',
    'agent.credential.issued', 'agent.credential.revoked', 'agent.credential.rotated',
    'policy.version.activated', 'policy.deactivated', 'commitment.created'
  ));

CREATE TABLE axiom.decision_commitments (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL,
  decision_id uuid NOT NULL,
  record_version integer NOT NULL CHECK (record_version = 1),
  protocol_version text NOT NULL CHECK (protocol_version = 'axiom-decision-commitment-v1'),
  canonicalization text NOT NULL CHECK (canonicalization = 'RFC8785-JCS'),
  hash_algorithm text NOT NULL CHECK (hash_algorithm = 'SHA-256'),
  domain_separator text NOT NULL CHECK (domain_separator = 'AXIOM:DECISION-COMMITMENT:v1'),
  commitment char(64) NOT NULL CHECK (commitment ~ '^[0-9a-f]{64}$'),
  salt bytea NOT NULL CHECK (octet_length(salt) = 32),
  canonical_record jsonb NOT NULL CHECK (jsonb_typeof(canonical_record) = 'object'),
  canonical_bytes bytea NOT NULL CHECK (octet_length(canonical_bytes) > 0),
  created_by uuid NOT NULL REFERENCES axiom.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, id),
  UNIQUE (workspace_id, decision_id),
  FOREIGN KEY (workspace_id, decision_id) REFERENCES axiom.decision_requests(workspace_id, id)
);
CREATE INDEX decision_commitments_workspace_created_idx ON axiom.decision_commitments (workspace_id, created_at DESC, id);

CREATE FUNCTION axiom.guard_commitment_insert() RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE decision_status text;
BEGIN
  SELECT status INTO decision_status FROM axiom.decision_requests
    WHERE workspace_id = NEW.workspace_id AND id = NEW.decision_id;
  IF decision_status IS NULL OR decision_status NOT IN ('policy_allowed','authorized') THEN
    RAISE EXCEPTION 'only approved decisions may receive commitments' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER decision_commitments_insert_guard
  BEFORE INSERT ON axiom.decision_commitments
  FOR EACH ROW EXECUTE FUNCTION axiom.guard_commitment_insert();

CREATE TABLE axiom.anchor_outbox (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL,
  commitment_id uuid NOT NULL,
  idempotency_key char(64) NOT NULL CHECK (idempotency_key ~ '^[0-9a-f]{64}$'),
  state text NOT NULL DEFAULT 'queued'
    CHECK (state IN ('queued','processing','submitted','submission_unknown','pending','confirmed','failed','verification_unavailable')),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0 AND attempt_count <= 8),
  next_attempt_at timestamptz DEFAULT now(),
  lease_owner text,
  lease_expires_at timestamptz,
  external_transaction_id text,
  last_error text CHECK (last_error IS NULL OR length(last_error) BETWEEN 1 AND 1000),
  reconciliation_required boolean NOT NULL DEFAULT false,
  submitted_at timestamptz,
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, id),
  UNIQUE (workspace_id, commitment_id),
  UNIQUE (workspace_id, idempotency_key),
  FOREIGN KEY (workspace_id, commitment_id) REFERENCES axiom.decision_commitments(workspace_id, id)
);
CREATE INDEX anchor_outbox_claim_idx ON axiom.anchor_outbox (workspace_id, state, next_attempt_at, id);

CREATE TABLE axiom.anchor_outbox_attempts (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL,
  outbox_id uuid NOT NULL,
  attempt_number integer NOT NULL CHECK (attempt_number > 0),
  outcome text NOT NULL CHECK (outcome IN ('claimed','retryable_failure','terminal_failure','submitted','submission_unknown','pending','confirmed','verification_unavailable','lease_recovered')),
  worker_id text NOT NULL CHECK (length(worker_id) BETWEEN 1 AND 120),
  external_transaction_id text,
  error text CHECK (error IS NULL OR length(error) BETWEEN 1 AND 1000),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (outbox_id, attempt_number, outcome),
  FOREIGN KEY (workspace_id, outbox_id) REFERENCES axiom.anchor_outbox(workspace_id, id)
);
CREATE INDEX anchor_outbox_attempts_lookup_idx ON axiom.anchor_outbox_attempts (workspace_id, outbox_id, occurred_at, id);

CREATE FUNCTION axiom.guard_commitment_immutable() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'commitment records are append-only' USING ERRCODE = '42501';
  END IF;
  IF ROW(NEW.id, NEW.workspace_id, NEW.decision_id, NEW.record_version, NEW.protocol_version,
         NEW.canonicalization, NEW.hash_algorithm, NEW.domain_separator, NEW.commitment,
         NEW.salt, NEW.canonical_record, NEW.canonical_bytes, NEW.created_by, NEW.created_at)
     IS DISTINCT FROM
     ROW(OLD.id, OLD.workspace_id, OLD.decision_id, OLD.record_version, OLD.protocol_version,
         OLD.canonicalization, OLD.hash_algorithm, OLD.domain_separator, OLD.commitment,
         OLD.salt, OLD.canonical_record, OLD.canonical_bytes, OLD.created_by, OLD.created_at) THEN
    RAISE EXCEPTION 'commitment records are immutable' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER decision_commitments_immutable_guard
  BEFORE UPDATE OR DELETE ON axiom.decision_commitments
  FOR EACH ROW EXECUTE FUNCTION axiom.guard_commitment_immutable();

CREATE FUNCTION axiom.guard_outbox_transition() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF ROW(NEW.id, NEW.workspace_id, NEW.commitment_id, NEW.idempotency_key, NEW.created_at)
     IS DISTINCT FROM ROW(OLD.id, OLD.workspace_id, OLD.commitment_id, OLD.idempotency_key, OLD.created_at) THEN
    RAISE EXCEPTION 'outbox identity fields are immutable' USING ERRCODE = '42501';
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
    (OLD.state = 'verification_unavailable' AND NEW.state = 'queued')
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
  IF NEW.state = 'confirmed' AND (NEW.external_transaction_id IS NULL OR NEW.confirmed_at IS NULL) THEN
    RAISE EXCEPTION 'confirmed outbox job requires verified transaction evidence' USING ERRCODE = '23514';
  END IF;
  IF NEW.state IN ('queued','failed','submitted','submission_unknown','pending','confirmed','verification_unavailable')
     AND (NEW.lease_owner IS NOT NULL OR NEW.lease_expires_at IS NOT NULL) THEN
    RAISE EXCEPTION 'non-processing outbox job cannot retain a lease' USING ERRCODE = '23514';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER anchor_outbox_transition_guard
  BEFORE UPDATE ON axiom.anchor_outbox
  FOR EACH ROW EXECUTE FUNCTION axiom.guard_outbox_transition();

CREATE FUNCTION axiom.guard_outbox_insert() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.state <> 'queued' OR NEW.attempt_count <> 0 OR NEW.next_attempt_at IS NULL
     OR NEW.lease_owner IS NOT NULL OR NEW.lease_expires_at IS NOT NULL THEN
    RAISE EXCEPTION 'outbox jobs must start queued without a lease' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER anchor_outbox_insert_guard
  BEFORE INSERT ON axiom.anchor_outbox
  FOR EACH ROW EXECUTE FUNCTION axiom.guard_outbox_insert();

ALTER TABLE axiom.decision_commitments ENABLE ROW LEVEL SECURITY;
ALTER TABLE axiom.decision_commitments FORCE ROW LEVEL SECURITY;
ALTER TABLE axiom.anchor_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE axiom.anchor_outbox FORCE ROW LEVEL SECURITY;
ALTER TABLE axiom.anchor_outbox_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE axiom.anchor_outbox_attempts FORCE ROW LEVEL SECURITY;

CREATE POLICY decision_commitments_member_read ON axiom.decision_commitments FOR SELECT TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = decision_commitments.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.revoked_at IS NULL));
CREATE POLICY decision_commitments_prepare_insert ON axiom.decision_commitments FOR INSERT TO axiom_app
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND created_by = axiom.current_user_id()
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = decision_commitments.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role IN ('admin','operator') AND m.revoked_at IS NULL));

CREATE POLICY anchor_outbox_member_read ON axiom.anchor_outbox FOR SELECT TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = anchor_outbox.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.revoked_at IS NULL));
CREATE POLICY anchor_outbox_prepare_insert ON axiom.anchor_outbox FOR INSERT TO axiom_app
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = anchor_outbox.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role IN ('admin','operator') AND m.revoked_at IS NULL));
CREATE POLICY anchor_outbox_worker_update ON axiom.anchor_outbox FOR UPDATE TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND NULLIF(current_setting('axiom.outbox_worker', true), '') IS NOT NULL
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = anchor_outbox.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role IN ('admin','operator') AND m.revoked_at IS NULL))
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid);

CREATE POLICY anchor_outbox_attempts_member_read ON axiom.anchor_outbox_attempts FOR SELECT TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = anchor_outbox_attempts.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.revoked_at IS NULL));
CREATE POLICY anchor_outbox_attempts_worker_insert ON axiom.anchor_outbox_attempts FOR INSERT TO axiom_app
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND NULLIF(current_setting('axiom.outbox_worker', true), '') IS NOT NULL);

DROP POLICY audit_events_operator_status_insert ON axiom.audit_events;
CREATE POLICY audit_events_operator_status_insert ON axiom.audit_events FOR INSERT TO axiom_app
  WITH CHECK (
    action IN ('agent.status.changed', 'commitment.created')
    AND workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND actor_user_id = axiom.current_user_id()
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = audit_events.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role = 'operator' AND m.revoked_at IS NULL)
  );

GRANT SELECT (id, workspace_id, decision_id, record_version, protocol_version, canonicalization,
  hash_algorithm, domain_separator, commitment, created_by, created_at) ON axiom.decision_commitments TO axiom_app;
GRANT SELECT (salt, canonical_record, canonical_bytes) ON axiom.decision_commitments TO axiom_app;
GRANT INSERT (id, workspace_id, decision_id, record_version, protocol_version, canonicalization,
  hash_algorithm, domain_separator, commitment, salt, canonical_record, canonical_bytes, created_by) ON axiom.decision_commitments TO axiom_app;
GRANT SELECT ON axiom.anchor_outbox TO axiom_app;
GRANT INSERT ON axiom.anchor_outbox TO axiom_app;
GRANT UPDATE (state, attempt_count, next_attempt_at, lease_owner, lease_expires_at, external_transaction_id,
  last_error, reconciliation_required, submitted_at, confirmed_at, updated_at) ON axiom.anchor_outbox TO axiom_app;
GRANT SELECT, INSERT ON axiom.anchor_outbox_attempts TO axiom_app;

RESET ROLE;

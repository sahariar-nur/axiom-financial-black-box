SET ROLE axiom_owner;

-- Keep policy semantics enforceable even if an internal caller reaches the
-- database without going through the HTTP validator.
CREATE FUNCTION axiom.validate_policy_criteria() RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  max_text text;
  threshold_text text;
BEGIN
  IF (SELECT count(*) FROM jsonb_object_keys(NEW.criteria)) <> 4
     OR NOT (NEW.criteria ? 'maxAmountMinor')
     OR NOT (NEW.criteria ? 'reviewThresholdMinor')
     OR NOT (NEW.criteria ? 'allowedCurrencies')
     OR NOT (NEW.criteria ? 'allowedCategories') THEN
    RAISE EXCEPTION 'invalid policy criteria keys' USING ERRCODE = '23514';
  END IF;

  max_text := NEW.criteria ->> 'maxAmountMinor';
  IF jsonb_typeof(NEW.criteria -> 'maxAmountMinor') <> 'string'
     OR max_text !~ '^[0-9]{1,38}$' OR max_text::numeric <= 0 THEN
    RAISE EXCEPTION 'invalid policy maximum' USING ERRCODE = '23514';
  END IF;

  IF jsonb_typeof(NEW.criteria -> 'reviewThresholdMinor') NOT IN ('string', 'null') THEN
    RAISE EXCEPTION 'invalid policy review threshold' USING ERRCODE = '23514';
  END IF;
  threshold_text := NEW.criteria ->> 'reviewThresholdMinor';
  IF threshold_text IS NOT NULL
     AND (threshold_text !~ '^[0-9]{1,38}$' OR threshold_text::numeric > max_text::numeric) THEN
    RAISE EXCEPTION 'invalid policy review threshold' USING ERRCODE = '23514';
  END IF;

  IF jsonb_typeof(NEW.criteria -> 'allowedCurrencies') <> 'array'
     OR jsonb_array_length(NEW.criteria -> 'allowedCurrencies') NOT BETWEEN 1 AND 20
     OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(NEW.criteria -> 'allowedCurrencies') item(value)
               WHERE value !~ '^[A-Z]{3}$')
     OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(NEW.criteria -> 'allowedCurrencies') item(value)
               GROUP BY value HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'invalid policy currencies' USING ERRCODE = '23514';
  END IF;

  IF jsonb_typeof(NEW.criteria -> 'allowedCategories') <> 'array'
     OR jsonb_array_length(NEW.criteria -> 'allowedCategories') NOT BETWEEN 1 AND 5
     OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(NEW.criteria -> 'allowedCategories') item(value)
               WHERE value NOT IN ('transfer','purchase','investment','withdrawal','other'))
     OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(NEW.criteria -> 'allowedCategories') item(value)
               GROUP BY value HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'invalid policy categories' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER spending_policy_criteria_guard
  BEFORE INSERT OR UPDATE ON axiom.spending_policy_versions
  FOR EACH ROW EXECUTE FUNCTION axiom.validate_policy_criteria();

CREATE FUNCTION axiom.enforce_policy_version_sequence() RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  expected_version integer;
BEGIN
  PERFORM 1 FROM axiom.spending_policies WHERE id = NEW.policy_id AND workspace_id = NEW.workspace_id FOR UPDATE;
  SELECT COALESCE(MAX(version), 0) + 1 INTO expected_version
    FROM axiom.spending_policy_versions WHERE policy_id = NEW.policy_id;
  IF NEW.version <> expected_version THEN
    RAISE EXCEPTION 'policy version must be the next version' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER spending_policy_version_sequence_guard
  BEFORE INSERT ON axiom.spending_policy_versions
  FOR EACH ROW EXECUTE FUNCTION axiom.enforce_policy_version_sequence();

CREATE OR REPLACE FUNCTION axiom.agent_context_id() RETURNS uuid
LANGUAGE sql STABLE PARALLEL SAFE
AS $$ SELECT NULLIF(current_setting('axiom.agent_id', true), '')::uuid $$;

ALTER TABLE axiom.audit_events DROP CONSTRAINT audit_events_action_check;
ALTER TABLE axiom.audit_events ADD CONSTRAINT audit_events_action_check
  CHECK (action IN (
    'workspace.name.updated',
    'agent.registered', 'agent.details.updated', 'agent.status.changed',
    'agent.credential.issued', 'agent.credential.revoked', 'agent.credential.rotated',
    'policy.version.activated', 'policy.deactivated'
  ));

CREATE TABLE axiom.agent_credentials (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL,
  agent_id uuid NOT NULL,
  label text NOT NULL CHECK (length(label) BETWEEN 1 AND 120),
  secret_hash text NOT NULL CHECK (length(secret_hash) BETWEEN 80 AND 300),
  created_by uuid NOT NULL REFERENCES axiom.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  failed_attempts integer NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0 AND failed_attempts <= 5),
  locked_until timestamptz,
  UNIQUE (workspace_id, id),
  FOREIGN KEY (workspace_id, agent_id) REFERENCES axiom.agents(workspace_id, id),
  CHECK (expires_at > created_at)
);
CREATE INDEX agent_credentials_agent_idx ON axiom.agent_credentials (workspace_id, agent_id, created_at DESC);

ALTER TABLE axiom.decision_requests RENAME COLUMN submitted_by TO submitted_by_user_id;
ALTER TABLE axiom.decision_requests ALTER COLUMN submitted_by_user_id DROP NOT NULL;
ALTER TABLE axiom.decision_requests ADD COLUMN submission_source text NOT NULL DEFAULT 'human'
  CHECK (submission_source IN ('human','agent'));
ALTER TABLE axiom.decision_requests ADD COLUMN submitted_by_agent_id uuid;
ALTER TABLE axiom.decision_requests ADD CONSTRAINT decision_requests_agent_submitter_fk
  FOREIGN KEY (workspace_id, submitted_by_agent_id) REFERENCES axiom.agents(workspace_id, id);
ALTER TABLE axiom.decision_requests ADD CONSTRAINT decision_requests_submitter_check CHECK (
  (submission_source = 'human' AND submitted_by_user_id IS NOT NULL AND submitted_by_agent_id IS NULL)
  OR (submission_source = 'agent' AND submitted_by_user_id IS NULL AND submitted_by_agent_id IS NOT NULL)
);

ALTER TABLE axiom.decision_events ALTER COLUMN actor_user_id DROP NOT NULL;
ALTER TABLE axiom.decision_events ADD COLUMN actor_agent_id uuid;
ALTER TABLE axiom.decision_events ADD CONSTRAINT decision_events_actor_check CHECK (
  (actor_user_id IS NOT NULL AND actor_agent_id IS NULL)
  OR (actor_user_id IS NULL AND actor_agent_id IS NOT NULL)
);
ALTER TABLE axiom.decision_events ADD CONSTRAINT decision_events_agent_fk
  FOREIGN KEY (workspace_id, actor_agent_id) REFERENCES axiom.agents(workspace_id, id);

ALTER TABLE axiom.decision_evidence ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE axiom.decision_evidence ADD COLUMN created_by_agent_id uuid;
ALTER TABLE axiom.decision_evidence ADD CONSTRAINT decision_evidence_creator_check CHECK (
  (created_by IS NOT NULL AND created_by_agent_id IS NULL)
  OR (created_by IS NULL AND created_by_agent_id IS NOT NULL)
);
ALTER TABLE axiom.decision_evidence ADD CONSTRAINT decision_evidence_agent_creator_fk
  FOREIGN KEY (workspace_id, created_by_agent_id) REFERENCES axiom.agents(workspace_id, id);

CREATE OR REPLACE FUNCTION axiom.guard_decision_request_update() RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  rule_criteria jsonb;
  expected_outcome text;
  expected_reasons text[] := ARRAY[]::text[];
  expected_currency_allowed boolean;
  expected_category_allowed boolean;
  expected_within_maximum boolean;
  expected_review boolean;
  max_amount numeric;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'submitted' OR NEW.policy_version_id IS NOT NULL OR NEW.policy_outcome IS NOT NULL
       OR NEW.evaluated_at IS NOT NULL OR NEW.evaluator_version IS NOT NULL
       OR NEW.authorized_amount_minor IS NOT NULL OR NEW.human_decision IS NOT NULL
       OR NEW.human_reason IS NOT NULL OR NEW.human_authorized_by IS NOT NULL
       OR NEW.human_authorized_at IS NOT NULL THEN
      RAISE EXCEPTION 'decision request must start unevaluated' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  IF ROW(NEW.id, NEW.workspace_id, NEW.agent_id, NEW.submitted_by_user_id, NEW.submitted_by_agent_id,
         NEW.submission_source, NEW.amount_minor, NEW.currency, NEW.action_category, NEW.purpose,
         NEW.metadata, NEW.created_at)
     IS DISTINCT FROM
     ROW(OLD.id, OLD.workspace_id, OLD.agent_id, OLD.submitted_by_user_id, OLD.submitted_by_agent_id,
         OLD.submission_source, OLD.amount_minor, OLD.currency, OLD.action_category, OLD.purpose,
         OLD.metadata, OLD.created_at) THEN
    RAISE EXCEPTION 'decision request facts are immutable' USING ERRCODE = '23514';
  END IF;

  IF OLD.status = 'submitted' THEN
    IF NEW.status NOT IN ('policy_allowed','policy_denied','human_review_required')
       OR NEW.policy_version_id IS NULL OR NEW.policy_outcome IS DISTINCT FROM NEW.status
       OR NEW.evaluated_at IS NULL OR NEW.evaluator_version IS NULL
       OR NEW.human_decision IS NOT NULL OR NEW.human_authorized_by IS NOT NULL THEN
      RAISE EXCEPTION 'invalid decision evaluation transition' USING ERRCODE = '23514';
    END IF;
    SELECT v.criteria INTO rule_criteria
      FROM axiom.spending_policies p
      JOIN axiom.spending_policy_versions v ON v.workspace_id = p.workspace_id
        AND v.policy_id = p.id AND v.id = p.current_version_id
      WHERE p.workspace_id = NEW.workspace_id AND p.is_active AND p.current_version_id = NEW.policy_version_id;
    IF rule_criteria IS NULL THEN
      RAISE EXCEPTION 'decision must use the current active policy version' USING ERRCODE = '23514';
    END IF;
    max_amount := (rule_criteria ->> 'maxAmountMinor')::numeric;
    expected_currency_allowed := COALESCE(rule_criteria -> 'allowedCurrencies' ? NEW.currency, false);
    expected_category_allowed := COALESCE(rule_criteria -> 'allowedCategories' ? NEW.action_category, false);
    expected_within_maximum := NEW.amount_minor <= max_amount;
    expected_review := rule_criteria ->> 'reviewThresholdMinor' IS NOT NULL
      AND NEW.amount_minor >= (rule_criteria ->> 'reviewThresholdMinor')::numeric;
    IF NOT expected_currency_allowed THEN expected_reasons := array_append(expected_reasons, 'CURRENCY_NOT_ALLOWED'); END IF;
    IF NOT expected_category_allowed THEN expected_reasons := array_append(expected_reasons, 'ACTION_CATEGORY_NOT_ALLOWED'); END IF;
    IF NOT expected_within_maximum THEN expected_reasons := array_append(expected_reasons, 'AMOUNT_EXCEEDS_POLICY_LIMIT'); END IF;
    IF cardinality(expected_reasons) > 0 THEN expected_outcome := 'policy_denied';
    ELSIF expected_review THEN expected_outcome := 'human_review_required'; expected_reasons := ARRAY['HUMAN_REVIEW_THRESHOLD_MET'];
    ELSE expected_outcome := 'policy_allowed'; expected_reasons := ARRAY['WITHIN_POLICY_LIMITS']; END IF;
    IF NEW.status IS DISTINCT FROM expected_outcome OR NEW.reason_codes IS DISTINCT FROM expected_reasons
       OR NEW.limit_comparisons IS DISTINCT FROM jsonb_build_object(
         'requestedAmountMinor', NEW.amount_minor::text, 'maximumAmountMinor', rule_criteria ->> 'maxAmountMinor',
         'withinMaximum', expected_within_maximum, 'currencyAllowed', expected_currency_allowed,
         'actionCategoryAllowed', expected_category_allowed, 'reviewThresholdMinor', rule_criteria -> 'reviewThresholdMinor',
         'humanReviewRequired', expected_review)
       OR NEW.evaluator_version IS DISTINCT FROM 'axiom-policy-evaluator/1'
       OR (expected_outcome = 'policy_allowed' AND NEW.authorized_amount_minor IS DISTINCT FROM NEW.amount_minor)
       OR (expected_outcome = 'policy_denied' AND NEW.authorized_amount_minor IS DISTINCT FROM 0)
       OR (expected_outcome = 'human_review_required' AND NEW.authorized_amount_minor IS NOT NULL) THEN
      RAISE EXCEPTION 'decision evaluation does not match its policy' USING ERRCODE = '23514';
    END IF;
  ELSIF OLD.status = 'human_review_required' THEN
    IF NEW.status NOT IN ('authorized','human_rejected') OR NEW.policy_version_id IS DISTINCT FROM OLD.policy_version_id
       OR NEW.policy_outcome IS DISTINCT FROM OLD.policy_outcome OR NEW.reason_codes IS DISTINCT FROM OLD.reason_codes
       OR NEW.limit_comparisons IS DISTINCT FROM OLD.limit_comparisons OR NEW.evaluator_version IS DISTINCT FROM OLD.evaluator_version
       OR NEW.evaluated_at IS DISTINCT FROM OLD.evaluated_at OR NEW.human_authorized_by IS DISTINCT FROM axiom.current_user_id()
       OR NULLIF(current_setting('axiom.workspace_role', true), '') IS DISTINCT FROM 'operator'
       OR (NEW.status = 'authorized' AND NEW.human_decision IS DISTINCT FROM 'approve')
       OR (NEW.status = 'human_rejected' AND NEW.human_decision IS DISTINCT FROM 'reject')
       OR NEW.human_reason IS NULL OR length(NEW.human_reason) NOT BETWEEN 1 AND 1000 OR NEW.human_authorized_at IS NULL THEN
      RAISE EXCEPTION 'invalid human authorization transition' USING ERRCODE = '23514';
    END IF;
  ELSE
    RAISE EXCEPTION 'decision request is immutable after evaluation' USING ERRCODE = '23514';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION axiom.record_decision_event() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, axiom
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO axiom.decision_events (workspace_id, decision_id, event_type, actor_user_id, actor_agent_id, details)
      VALUES (NEW.workspace_id, NEW.id, 'request.submitted', NEW.submitted_by_user_id, NEW.submitted_by_agent_id,
        jsonb_build_object('status', NEW.status, 'submissionSource', NEW.submission_source));
    RETURN NEW;
  ELSIF OLD.status = 'submitted' THEN
    INSERT INTO axiom.decision_events (workspace_id, decision_id, event_type, actor_user_id, details)
      VALUES (NEW.workspace_id, NEW.id, 'policy.evaluated', axiom.current_user_id(),
        jsonb_build_object('outcome', NEW.policy_outcome, 'policyVersionId', NEW.policy_version_id,
          'reasonCodes', NEW.reason_codes, 'limitComparisons', NEW.limit_comparisons,
          'evaluatorVersion', NEW.evaluator_version, 'evaluatedAt', NEW.evaluated_at));
    RETURN NEW;
  ELSE
    INSERT INTO axiom.decision_events (workspace_id, decision_id, event_type, actor_user_id, reason, details)
      VALUES (NEW.workspace_id, NEW.id, CASE WHEN NEW.human_decision = 'approve' THEN 'authorization.approved' ELSE 'authorization.rejected' END,
        NEW.human_authorized_by, NEW.human_reason,
        jsonb_build_object('decision', NEW.human_decision, 'authorizedAmountMinor', NEW.authorized_amount_minor,
          'authorizedAt', NEW.human_authorized_at));
    RETURN NEW;
  END IF;
END;
$$;

DROP POLICY decision_request_member_insert ON axiom.decision_requests;
CREATE POLICY decision_request_member_insert ON axiom.decision_requests FOR INSERT TO axiom_app
  WITH CHECK (submission_source = 'human' AND workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND submitted_by_user_id = axiom.current_user_id() AND submitted_by_agent_id IS NULL
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = decision_requests.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role IN ('admin','operator') AND m.revoked_at IS NULL)
    AND EXISTS (SELECT 1 FROM axiom.agents a WHERE a.workspace_id = decision_requests.workspace_id
      AND a.id = decision_requests.agent_id AND a.status = 'active'));
CREATE POLICY decision_request_agent_insert ON axiom.decision_requests FOR INSERT TO axiom_app
  WITH CHECK (submission_source = 'agent' AND submitted_by_user_id IS NULL
    AND submitted_by_agent_id = axiom.agent_context_id()
    AND workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.agents a WHERE a.workspace_id = decision_requests.workspace_id
      AND a.id = decision_requests.agent_id AND a.id = axiom.agent_context_id() AND a.status = 'active'));

DROP POLICY decision_idempotency_member_read ON axiom.decision_idempotency;
CREATE POLICY decision_idempotency_member_read ON axiom.decision_idempotency FOR SELECT TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND ((EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = decision_idempotency.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.revoked_at IS NULL))
      OR agent_id = axiom.agent_context_id()));
DROP POLICY decision_idempotency_member_insert ON axiom.decision_idempotency;
CREATE POLICY decision_idempotency_member_insert ON axiom.decision_idempotency FOR INSERT TO axiom_app
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND ((EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = decision_idempotency.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role IN ('admin','operator') AND m.revoked_at IS NULL)
      AND EXISTS (SELECT 1 FROM axiom.decision_requests d WHERE d.workspace_id = decision_idempotency.workspace_id
        AND d.agent_id = decision_idempotency.agent_id AND d.id = decision_idempotency.decision_id
        AND d.submitted_by_user_id = axiom.current_user_id() AND d.created_at = now()))
      OR (agent_id = axiom.agent_context_id() AND EXISTS (SELECT 1 FROM axiom.decision_requests d
        WHERE d.workspace_id = decision_idempotency.workspace_id AND d.agent_id = decision_idempotency.agent_id
          AND d.id = decision_idempotency.decision_id AND d.submission_source = 'agent'
          AND d.submitted_by_agent_id = axiom.agent_context_id() AND d.created_at = now()))));

DROP POLICY decision_evidence_member_insert ON axiom.decision_evidence;
CREATE POLICY decision_evidence_member_insert ON axiom.decision_evidence FOR INSERT TO axiom_app
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND ((created_by = axiom.current_user_id()
      AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = decision_evidence.workspace_id
        AND m.user_id = axiom.current_user_id() AND m.role IN ('admin','operator') AND m.revoked_at IS NULL)
      AND EXISTS (SELECT 1 FROM axiom.decision_requests d WHERE d.workspace_id = decision_evidence.workspace_id
        AND d.id = decision_evidence.decision_id AND d.submitted_by_user_id = axiom.current_user_id()
        AND d.status = 'submitted' AND d.created_at = now()))
      OR (EXISTS (SELECT 1 FROM axiom.decision_requests d WHERE d.workspace_id = decision_evidence.workspace_id
        AND d.id = decision_evidence.decision_id AND d.submission_source = 'agent'
        AND d.submitted_by_agent_id = axiom.agent_context_id() AND d.status = 'submitted' AND d.created_at = now())
        AND created_by IS NULL AND created_by_agent_id = axiom.agent_context_id())));

CREATE POLICY agents_agent_context_read ON axiom.agents FOR SELECT TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND id = axiom.agent_context_id() AND status = 'active');

DROP POLICY decision_request_member_read ON axiom.decision_requests;
CREATE POLICY decision_request_member_read ON axiom.decision_requests FOR SELECT TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND (EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = decision_requests.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.revoked_at IS NULL)
      OR (submission_source = 'agent' AND submitted_by_agent_id = axiom.agent_context_id())));

DROP POLICY decision_evidence_member_read ON axiom.decision_evidence;
CREATE POLICY decision_evidence_member_read ON axiom.decision_evidence FOR SELECT TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND (EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = decision_evidence.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.revoked_at IS NULL)
      OR EXISTS (SELECT 1 FROM axiom.decision_requests d WHERE d.workspace_id = decision_evidence.workspace_id
        AND d.id = decision_evidence.decision_id AND d.submission_source = 'agent'
        AND d.submitted_by_agent_id = axiom.agent_context_id())));

DROP POLICY decision_event_member_read ON axiom.decision_events;
CREATE POLICY decision_event_member_read ON axiom.decision_events FOR SELECT TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND (EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = decision_events.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.revoked_at IS NULL)
      OR EXISTS (SELECT 1 FROM axiom.decision_requests d WHERE d.workspace_id = decision_events.workspace_id
        AND d.id = decision_events.decision_id AND d.submission_source = 'agent'
        AND d.submitted_by_agent_id = axiom.agent_context_id())));

DROP POLICY decision_event_owner_insert ON axiom.decision_events;
CREATE POLICY decision_event_owner_insert ON axiom.decision_events FOR INSERT TO axiom_owner
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND ((actor_user_id = axiom.current_user_id() AND actor_agent_id IS NULL)
      OR (actor_user_id IS NULL AND actor_agent_id = axiom.agent_context_id())));

ALTER TABLE axiom.agent_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE axiom.agent_credentials FORCE ROW LEVEL SECURITY;
CREATE POLICY agent_credential_admin_read ON axiom.agent_credentials FOR SELECT TO axiom_app
  USING ((workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
      AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = agent_credentials.workspace_id
        AND m.user_id = axiom.current_user_id() AND m.role = 'admin' AND m.revoked_at IS NULL))
    OR id = NULLIF(current_setting('axiom.credential_lookup_id', true), '')::uuid);
CREATE POLICY agent_credential_admin_insert ON axiom.agent_credentials FOR INSERT TO axiom_app
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND created_by = axiom.current_user_id()
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = agent_credentials.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role = 'admin' AND m.revoked_at IS NULL));
CREATE POLICY agent_credential_admin_update ON axiom.agent_credentials FOR UPDATE TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = agent_credentials.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role = 'admin' AND m.revoked_at IS NULL))
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = agent_credentials.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role = 'admin' AND m.revoked_at IS NULL));
-- The agent verifier takes a share lock while hashing so a concurrent Admin
-- revocation cannot commit between credential lookup and request creation.
CREATE POLICY agent_credential_lookup_lock ON axiom.agent_credentials FOR UPDATE TO axiom_app
  USING (id = NULLIF(current_setting('axiom.credential_lookup_id', true), '')::uuid)
  WITH CHECK (id = NULLIF(current_setting('axiom.credential_lookup_id', true), '')::uuid);

GRANT EXECUTE ON FUNCTION axiom.agent_context_id() TO axiom_app;
GRANT SELECT, INSERT ON axiom.agent_credentials TO axiom_app;
GRANT UPDATE (label, expires_at, revoked_at, failed_attempts, locked_until) ON axiom.agent_credentials TO axiom_app;
GRANT SELECT (id, workspace_id, agent_id, label, secret_hash, created_at, expires_at, revoked_at) ON axiom.agent_credentials TO axiom_app;
GRANT SELECT (submitted_by_user_id, submitted_by_agent_id, submission_source) ON axiom.decision_requests TO axiom_app;
GRANT SELECT (actor_user_id, actor_agent_id) ON axiom.decision_events TO axiom_app;

RESET ROLE;

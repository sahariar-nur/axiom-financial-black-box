SET ROLE axiom_owner;

ALTER TABLE axiom.agents
  ADD CONSTRAINT agents_workspace_id_id_unique UNIQUE (workspace_id, id);

ALTER TABLE axiom.audit_events DROP CONSTRAINT audit_events_action_check;
ALTER TABLE axiom.audit_events ADD CONSTRAINT audit_events_action_check
  CHECK (action IN (
    'workspace.name.updated',
    'agent.registered', 'agent.details.updated', 'agent.status.changed',
    'policy.version.activated', 'policy.deactivated'
  ));

CREATE TABLE axiom.spending_policies (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES axiom.workspaces(id),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  current_version_id uuid,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid NOT NULL REFERENCES axiom.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT is_active OR current_version_id IS NOT NULL),
  UNIQUE (workspace_id),
  UNIQUE (workspace_id, id)
);

CREATE TABLE axiom.spending_policy_versions (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL,
  policy_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  policy_name text NOT NULL CHECK (length(policy_name) BETWEEN 1 AND 120),
  criteria jsonb NOT NULL CHECK (jsonb_typeof(criteria) = 'object'),
  created_by uuid NOT NULL REFERENCES axiom.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (policy_id, version),
  UNIQUE (workspace_id, id),
  UNIQUE (workspace_id, policy_id, id),
  FOREIGN KEY (workspace_id, policy_id) REFERENCES axiom.spending_policies(workspace_id, id)
);

ALTER TABLE axiom.spending_policies
  ADD CONSTRAINT spending_policies_current_version_fk
  FOREIGN KEY (workspace_id, id, current_version_id)
  REFERENCES axiom.spending_policy_versions(workspace_id, policy_id, id);

CREATE TABLE axiom.decision_requests (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL,
  agent_id uuid NOT NULL,
  submitted_by uuid NOT NULL REFERENCES axiom.users(id),
  amount_minor numeric(38,0) NOT NULL CHECK (amount_minor > 0),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  action_category text NOT NULL CHECK (action_category IN ('transfer','purchase','investment','withdrawal','other')),
  purpose text NOT NULL CHECK (length(purpose) BETWEEN 1 AND 2000),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  status text NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('submitted','policy_allowed','policy_denied','human_review_required','authorized','human_rejected')),
  policy_version_id uuid,
  policy_outcome text CHECK (policy_outcome IN ('policy_allowed','policy_denied','human_review_required')),
  reason_codes text[] NOT NULL DEFAULT '{}',
  limit_comparisons jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(limit_comparisons) = 'object'),
  evaluator_version text,
  evaluated_at timestamptz,
  authorized_amount_minor numeric(38,0),
  human_decision text CHECK (human_decision IN ('approve','reject')),
  human_reason text,
  human_authorized_by uuid REFERENCES axiom.users(id),
  human_authorized_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (workspace_id, agent_id) REFERENCES axiom.agents(workspace_id, id),
  FOREIGN KEY (workspace_id, policy_version_id) REFERENCES axiom.spending_policy_versions(workspace_id, id),
  UNIQUE (workspace_id, id),
  CHECK (
    (status = 'submitted' AND policy_version_id IS NULL AND policy_outcome IS NULL AND evaluated_at IS NULL
      AND evaluator_version IS NULL AND authorized_amount_minor IS NULL AND human_decision IS NULL
      AND human_reason IS NULL AND human_authorized_by IS NULL AND human_authorized_at IS NULL)
    OR
    (status IN ('policy_allowed','policy_denied','human_review_required','authorized','human_rejected')
      AND policy_version_id IS NOT NULL AND policy_outcome IS NOT NULL AND evaluated_at IS NOT NULL
      AND evaluator_version IS NOT NULL)
  ),
  CHECK (
    (status IN ('submitted','human_review_required') AND authorized_amount_minor IS NULL)
    OR (status IN ('policy_allowed','authorized') AND authorized_amount_minor = amount_minor)
    OR (status IN ('policy_denied','human_rejected') AND authorized_amount_minor = 0)
  ),
  CHECK (
    (status IN ('authorized','human_rejected') AND human_decision IS NOT NULL AND human_reason IS NOT NULL
      AND human_authorized_by IS NOT NULL AND human_authorized_at IS NOT NULL)
    OR
    (status NOT IN ('authorized','human_rejected') AND human_decision IS NULL AND human_reason IS NULL
      AND human_authorized_by IS NULL AND human_authorized_at IS NULL)
  )
);

CREATE TABLE axiom.decision_idempotency (
  workspace_id uuid NOT NULL,
  agent_id uuid NOT NULL,
  key_digest char(64) NOT NULL CHECK (key_digest ~ '^[0-9a-f]{64}$'),
  request_digest char(64) NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  decision_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (workspace_id, agent_id, key_digest),
  FOREIGN KEY (workspace_id, agent_id) REFERENCES axiom.agents(workspace_id, id),
  FOREIGN KEY (workspace_id, decision_id) REFERENCES axiom.decision_requests(workspace_id, id)
);

CREATE TABLE axiom.decision_evidence (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL,
  decision_id uuid NOT NULL,
  reference_kind text NOT NULL CHECK (reference_kind IN ('internal_record','document_reference','transaction_reference')),
  reference_key text NOT NULL CHECK (length(reference_key) BETWEEN 1 AND 200 AND reference_key !~* '^[a-z][a-z0-9+.-]*://' AND reference_key !~* '^https?'),
  label text NOT NULL CHECK (length(label) BETWEEN 1 AND 120),
  content_sha256 char(64) CHECK (content_sha256 IS NULL OR content_sha256 ~ '^[0-9a-f]{64}$'),
  created_by uuid NOT NULL REFERENCES axiom.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (workspace_id, decision_id) REFERENCES axiom.decision_requests(workspace_id, id),
  UNIQUE (workspace_id, decision_id, id)
);

CREATE TABLE axiom.decision_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  decision_id uuid NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('request.submitted','policy.evaluated','authorization.approved','authorization.rejected')),
  actor_user_id uuid NOT NULL REFERENCES axiom.users(id),
  reason text CHECK (reason IS NULL OR length(reason) BETWEEN 1 AND 1000),
  details jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (workspace_id, decision_id) REFERENCES axiom.decision_requests(workspace_id, id)
);

CREATE INDEX decision_requests_workspace_created_idx ON axiom.decision_requests (workspace_id, created_at DESC, id);
CREATE INDEX decision_events_decision_created_idx ON axiom.decision_events (workspace_id, decision_id, created_at, id);
CREATE INDEX decision_evidence_decision_idx ON axiom.decision_evidence (workspace_id, decision_id, created_at, id);

CREATE FUNCTION axiom.guard_decision_request_update() RETURNS trigger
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

  IF ROW(NEW.id, NEW.workspace_id, NEW.agent_id, NEW.submitted_by, NEW.amount_minor, NEW.currency,
         NEW.action_category, NEW.purpose, NEW.metadata, NEW.created_at)
     IS DISTINCT FROM
     ROW(OLD.id, OLD.workspace_id, OLD.agent_id, OLD.submitted_by, OLD.amount_minor, OLD.currency,
         OLD.action_category, OLD.purpose, OLD.metadata, OLD.created_at) THEN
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
      WHERE p.workspace_id = NEW.workspace_id AND p.is_active AND p.current_version_id = NEW.policy_version_id
      ;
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
         'requestedAmountMinor', NEW.amount_minor::text,
         'maximumAmountMinor', rule_criteria ->> 'maxAmountMinor',
         'withinMaximum', expected_within_maximum,
         'currencyAllowed', expected_currency_allowed,
         'actionCategoryAllowed', expected_category_allowed,
         'reviewThresholdMinor', rule_criteria -> 'reviewThresholdMinor',
         'humanReviewRequired', expected_review)
       OR NEW.evaluator_version IS DISTINCT FROM 'axiom-policy-evaluator/1'
       OR (expected_outcome = 'policy_allowed' AND NEW.authorized_amount_minor IS DISTINCT FROM NEW.amount_minor)
       OR (expected_outcome = 'policy_denied' AND NEW.authorized_amount_minor IS DISTINCT FROM 0)
       OR (expected_outcome = 'human_review_required' AND NEW.authorized_amount_minor IS NOT NULL) THEN
      RAISE EXCEPTION 'decision evaluation does not match its policy' USING ERRCODE = '23514';
    END IF;
  ELSIF OLD.status = 'human_review_required' THEN
    IF NEW.status NOT IN ('authorized','human_rejected')
       OR NEW.policy_version_id IS DISTINCT FROM OLD.policy_version_id
       OR NEW.policy_outcome IS DISTINCT FROM OLD.policy_outcome
       OR NEW.reason_codes IS DISTINCT FROM OLD.reason_codes
       OR NEW.limit_comparisons IS DISTINCT FROM OLD.limit_comparisons
       OR NEW.evaluator_version IS DISTINCT FROM OLD.evaluator_version
       OR NEW.evaluated_at IS DISTINCT FROM OLD.evaluated_at
       OR NEW.human_authorized_by IS DISTINCT FROM axiom.current_user_id()
       OR NULLIF(current_setting('axiom.workspace_role', true), '') IS DISTINCT FROM 'operator'
       OR (NEW.status = 'authorized' AND NEW.human_decision IS DISTINCT FROM 'approve')
       OR (NEW.status = 'human_rejected' AND NEW.human_decision IS DISTINCT FROM 'reject')
       OR NEW.human_reason IS NULL OR length(NEW.human_reason) NOT BETWEEN 1 AND 1000
       OR NEW.human_authorized_at IS NULL THEN
      RAISE EXCEPTION 'invalid human authorization transition' USING ERRCODE = '23514';
    END IF;
  ELSE
    RAISE EXCEPTION 'decision request is immutable after evaluation' USING ERRCODE = '23514';
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER decision_request_update_guard BEFORE UPDATE ON axiom.decision_requests
  FOR EACH ROW EXECUTE FUNCTION axiom.guard_decision_request_update();
CREATE TRIGGER decision_request_insert_guard BEFORE INSERT ON axiom.decision_requests
  FOR EACH ROW EXECUTE FUNCTION axiom.guard_decision_request_update();

CREATE FUNCTION axiom.record_decision_event() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, axiom
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO axiom.decision_events (workspace_id, decision_id, event_type, actor_user_id, details)
      VALUES (NEW.workspace_id, NEW.id, 'request.submitted', NEW.submitted_by,
        jsonb_build_object('status', NEW.status));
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
      VALUES (NEW.workspace_id, NEW.id,
        CASE WHEN NEW.human_decision = 'approve' THEN 'authorization.approved' ELSE 'authorization.rejected' END,
        NEW.human_authorized_by, NEW.human_reason,
        jsonb_build_object('decision', NEW.human_decision, 'authorizedAmountMinor', NEW.authorized_amount_minor,
          'authorizedAt', NEW.human_authorized_at));
    RETURN NEW;
  END IF;
END;
$$;

CREATE TRIGGER decision_request_event_append AFTER INSERT OR UPDATE OF status ON axiom.decision_requests
  FOR EACH ROW EXECUTE FUNCTION axiom.record_decision_event();

ALTER TABLE axiom.spending_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE axiom.spending_policies FORCE ROW LEVEL SECURITY;
CREATE POLICY spending_policy_member_read ON axiom.spending_policies FOR SELECT TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = spending_policies.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.revoked_at IS NULL));
CREATE POLICY spending_policy_admin_insert ON axiom.spending_policies FOR INSERT TO axiom_app
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND created_by = axiom.current_user_id()
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = spending_policies.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role = 'admin' AND m.revoked_at IS NULL));
CREATE POLICY spending_policy_admin_update ON axiom.spending_policies FOR UPDATE TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = spending_policies.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role = 'admin' AND m.revoked_at IS NULL))
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = spending_policies.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role = 'admin' AND m.revoked_at IS NULL));

ALTER TABLE axiom.spending_policy_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE axiom.spending_policy_versions FORCE ROW LEVEL SECURITY;
CREATE POLICY policy_version_member_read ON axiom.spending_policy_versions FOR SELECT TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = spending_policy_versions.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.revoked_at IS NULL));
CREATE POLICY policy_version_admin_insert ON axiom.spending_policy_versions FOR INSERT TO axiom_app
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND created_by = axiom.current_user_id()
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = spending_policy_versions.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role = 'admin' AND m.revoked_at IS NULL));

ALTER TABLE axiom.decision_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE axiom.decision_requests FORCE ROW LEVEL SECURITY;
CREATE POLICY decision_request_member_read ON axiom.decision_requests FOR SELECT TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = decision_requests.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.revoked_at IS NULL));
CREATE POLICY decision_request_member_insert ON axiom.decision_requests FOR INSERT TO axiom_app
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND submitted_by = axiom.current_user_id()
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = decision_requests.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role IN ('admin','operator') AND m.revoked_at IS NULL)
    AND EXISTS (SELECT 1 FROM axiom.agents a WHERE a.workspace_id = decision_requests.workspace_id
      AND a.id = decision_requests.agent_id AND a.status = 'active'));
CREATE POLICY decision_request_member_update ON axiom.decision_requests FOR UPDATE TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = decision_requests.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role IN ('admin','operator') AND m.revoked_at IS NULL))
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = decision_requests.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role IN ('admin','operator') AND m.revoked_at IS NULL));

ALTER TABLE axiom.decision_idempotency ENABLE ROW LEVEL SECURITY;
ALTER TABLE axiom.decision_idempotency FORCE ROW LEVEL SECURITY;
CREATE POLICY decision_idempotency_member_read ON axiom.decision_idempotency FOR SELECT TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = decision_idempotency.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.revoked_at IS NULL));
CREATE POLICY decision_idempotency_member_insert ON axiom.decision_idempotency FOR INSERT TO axiom_app
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = decision_idempotency.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role IN ('admin','operator') AND m.revoked_at IS NULL)
    AND EXISTS (SELECT 1 FROM axiom.decision_requests d WHERE d.workspace_id = decision_idempotency.workspace_id
      AND d.agent_id = decision_idempotency.agent_id AND d.id = decision_idempotency.decision_id
      AND d.submitted_by = axiom.current_user_id() AND d.created_at = now()));
CREATE POLICY decision_idempotency_expired_delete ON axiom.decision_idempotency FOR DELETE TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid AND expires_at <= now()
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = decision_idempotency.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role IN ('admin','operator') AND m.revoked_at IS NULL));

ALTER TABLE axiom.decision_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE axiom.decision_evidence FORCE ROW LEVEL SECURITY;
CREATE POLICY decision_evidence_member_read ON axiom.decision_evidence FOR SELECT TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = decision_evidence.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.revoked_at IS NULL));
CREATE POLICY decision_evidence_member_insert ON axiom.decision_evidence FOR INSERT TO axiom_app
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND created_by = axiom.current_user_id()
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = decision_evidence.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role IN ('admin','operator') AND m.revoked_at IS NULL)
    AND EXISTS (SELECT 1 FROM axiom.decision_requests d WHERE d.workspace_id = decision_evidence.workspace_id
      AND d.id = decision_evidence.decision_id AND d.submitted_by = axiom.current_user_id()
      AND d.status = 'submitted' AND d.created_at = now()));

ALTER TABLE axiom.decision_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE axiom.decision_events FORCE ROW LEVEL SECURITY;
CREATE POLICY decision_event_owner_insert ON axiom.decision_events FOR INSERT TO axiom_owner
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND actor_user_id = axiom.current_user_id());
CREATE POLICY decision_event_member_read ON axiom.decision_events FOR SELECT TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = decision_events.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.revoked_at IS NULL));
GRANT SELECT, INSERT ON axiom.spending_policies TO axiom_app;
GRANT UPDATE (name, current_version_id, is_active) ON axiom.spending_policies TO axiom_app;
GRANT SELECT, INSERT ON axiom.spending_policy_versions TO axiom_app;
GRANT SELECT, INSERT ON axiom.decision_requests TO axiom_app;
GRANT UPDATE (status, policy_version_id, policy_outcome, reason_codes, limit_comparisons, evaluator_version, evaluated_at,
  authorized_amount_minor, human_decision, human_reason, human_authorized_by, human_authorized_at, updated_at)
  ON axiom.decision_requests TO axiom_app;
GRANT SELECT, INSERT, DELETE ON axiom.decision_idempotency TO axiom_app;
GRANT SELECT, INSERT ON axiom.decision_evidence TO axiom_app;
GRANT SELECT ON axiom.decision_events TO axiom_app;
GRANT EXECUTE ON FUNCTION axiom.guard_decision_request_update() TO axiom_app;
GRANT EXECUTE ON FUNCTION axiom.record_decision_event() TO axiom_app;

CREATE POLICY audit_events_decision_admin_insert ON axiom.audit_events FOR INSERT TO axiom_app
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND actor_user_id = axiom.current_user_id()
    AND action IN ('policy.version.activated','policy.deactivated')
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = audit_events.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role = 'admin' AND m.revoked_at IS NULL));

RESET ROLE;

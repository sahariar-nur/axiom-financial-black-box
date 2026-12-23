SET ROLE axiom_owner;

CREATE TABLE axiom.agents (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES axiom.workspaces(id),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 100 AND name = btrim(name)),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 2000),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'archived')),
  created_by uuid NOT NULL REFERENCES axiom.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, id)
);
CREATE UNIQUE INDEX agents_workspace_name_unique ON axiom.agents (workspace_id, lower(name));
CREATE INDEX agents_workspace_created_idx ON axiom.agents (workspace_id, created_at DESC, id);

ALTER TABLE axiom.agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE axiom.agents FORCE ROW LEVEL SECURITY;
CREATE POLICY agents_member_read ON axiom.agents FOR SELECT TO axiom_app
  USING (
    workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = agents.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.revoked_at IS NULL)
  );
CREATE POLICY agents_admin_insert ON axiom.agents FOR INSERT TO axiom_app
  WITH CHECK (
    workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND created_by = axiom.current_user_id()
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = agents.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role = 'admin' AND m.revoked_at IS NULL)
  );
CREATE POLICY agents_admin_update ON axiom.agents FOR UPDATE TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = agents.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role = 'admin' AND m.revoked_at IS NULL))
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = agents.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role = 'admin' AND m.revoked_at IS NULL));
CREATE POLICY agents_operator_status ON axiom.agents FOR UPDATE TO axiom_app
  USING (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND status IN ('active', 'paused')
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = agents.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role = 'operator' AND m.revoked_at IS NULL))
  WITH CHECK (workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND status IN ('active', 'paused')
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = agents.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role = 'operator' AND m.revoked_at IS NULL));

CREATE FUNCTION axiom.guard_agent_update() RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE actor_role text;
BEGIN
  SELECT role INTO actor_role FROM axiom.memberships
    WHERE workspace_id = OLD.workspace_id AND user_id = axiom.current_user_id() AND revoked_at IS NULL;
  IF OLD.status = 'archived' AND NEW.status IS DISTINCT FROM 'archived' THEN
    RAISE EXCEPTION 'archived agents cannot be resumed' USING ERRCODE = '23514';
  END IF;
  IF actor_role = 'operator' AND (
      NEW.name IS DISTINCT FROM OLD.name OR NEW.description IS DISTINCT FROM OLD.description
      OR NEW.status NOT IN ('active', 'paused')) THEN
    RAISE EXCEPTION 'operator may only change active agent status';
  END IF;
  IF actor_role NOT IN ('admin', 'operator') THEN
    RAISE EXCEPTION 'agent update denied';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END
$$;
CREATE TRIGGER agents_update_guard BEFORE UPDATE ON axiom.agents
  FOR EACH ROW EXECUTE FUNCTION axiom.guard_agent_update();

ALTER TABLE axiom.audit_events ADD COLUMN target_id uuid;
UPDATE axiom.audit_events SET target_id = workspace_id;
ALTER TABLE axiom.audit_events ALTER COLUMN target_id SET NOT NULL;
CREATE POLICY workspace_member_directory_read ON axiom.memberships FOR SELECT TO axiom_app
  USING (
    workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND revoked_at IS NULL
    AND NULLIF(current_setting('axiom.workspace_role', true), '') IN ('admin', 'auditor')
  );
CREATE POLICY workspace_membership_directory_read ON axiom.workspaces FOR SELECT TO axiom_app
  USING (EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = workspaces.id
    AND m.user_id = axiom.current_user_id() AND m.revoked_at IS NULL));
ALTER TABLE axiom.audit_events DROP CONSTRAINT audit_events_action_check;
ALTER TABLE axiom.audit_events ADD CONSTRAINT audit_events_action_check
  CHECK (action IN ('workspace.name.updated', 'agent.registered', 'agent.details.updated', 'agent.status.changed'));
DROP POLICY audit_events_admin_insert ON axiom.audit_events;
CREATE POLICY audit_events_admin_insert ON axiom.audit_events FOR INSERT TO axiom_app
  WITH CHECK (
    workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND actor_user_id = axiom.current_user_id()
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = audit_events.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role = 'admin' AND m.revoked_at IS NULL)
  );
CREATE POLICY audit_events_operator_status_insert ON axiom.audit_events FOR INSERT TO axiom_app
  WITH CHECK (
    action = 'agent.status.changed'
    AND workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND actor_user_id = axiom.current_user_id()
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = audit_events.workspace_id
      AND m.user_id = axiom.current_user_id() AND m.role = 'operator' AND m.revoked_at IS NULL)
  );

RESET ROLE;
GRANT SELECT, INSERT ON axiom.agents TO axiom_app;
GRANT UPDATE (name, description, status, updated_at) ON axiom.agents TO axiom_app;
GRANT EXECUTE ON FUNCTION axiom.guard_agent_update() TO axiom_app;
GRANT INSERT (id, workspace_id, actor_user_id, action, target_id) ON axiom.audit_events TO axiom_app;

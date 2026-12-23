-- Permit lookup of exactly the external identity supplied by the verified
-- server-side Auth0 session. The app role has no general user directory view.
SET ROLE axiom_owner;
CREATE POLICY users_identity_mapping_read ON axiom.users FOR SELECT TO axiom_app
  USING (
    issuer = NULLIF(current_setting('axiom.auth_issuer', true), '')
    AND subject = NULLIF(current_setting('axiom.auth_subject', true), '')
    AND disabled_at IS NULL
  );

CREATE TABLE axiom.audit_events (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES axiom.workspaces(id),
  actor_user_id uuid NOT NULL REFERENCES axiom.users(id),
  action text NOT NULL CHECK (action IN ('workspace.name.updated')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_events_workspace_created_idx
  ON axiom.audit_events (workspace_id, created_at DESC, id);

ALTER TABLE axiom.audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE axiom.audit_events FORCE ROW LEVEL SECURITY;
CREATE POLICY audit_events_member_read ON axiom.audit_events FOR SELECT TO axiom_app
  USING (
    workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM axiom.memberships m
      WHERE m.workspace_id = audit_events.workspace_id
        AND m.user_id = axiom.current_user_id()
        AND m.revoked_at IS NULL
    )
  );
CREATE POLICY audit_events_admin_insert ON axiom.audit_events FOR INSERT TO axiom_app
  WITH CHECK (
    workspace_id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND actor_user_id = axiom.current_user_id()
    AND EXISTS (
      SELECT 1 FROM axiom.memberships m
      WHERE m.workspace_id = audit_events.workspace_id
        AND m.user_id = axiom.current_user_id()
        AND m.role = 'admin'
        AND m.revoked_at IS NULL
    )
  );

CREATE POLICY workspace_admin_update ON axiom.workspaces FOR UPDATE TO axiom_app
  USING (
    id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM axiom.memberships m
      WHERE m.workspace_id = axiom.workspaces.id
        AND m.user_id = axiom.current_user_id()
        AND m.role = 'admin'
        AND m.revoked_at IS NULL
    )
  )
  WITH CHECK (
    id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM axiom.memberships m
      WHERE m.workspace_id = axiom.workspaces.id
        AND m.user_id = axiom.current_user_id()
        AND m.role = 'admin'
        AND m.revoked_at IS NULL
    )
  );

RESET ROLE;

GRANT SELECT ON axiom.audit_events TO axiom_app;
GRANT INSERT (id, workspace_id, actor_user_id, action) ON axiom.audit_events TO axiom_app;
GRANT UPDATE (name) ON axiom.workspaces TO axiom_app;

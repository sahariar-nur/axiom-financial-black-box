SET ROLE axiom_owner;

DROP POLICY workspace_membership_directory_read ON axiom.workspaces;
CREATE POLICY workspace_membership_directory_read ON axiom.workspaces FOR SELECT TO axiom_app
  USING (
    id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND NULLIF(current_setting('axiom.workspace_role', true), '') IN ('admin', 'auditor')
    AND EXISTS (
      SELECT 1 FROM axiom.memberships m
      WHERE m.workspace_id = workspaces.id
        AND m.user_id = axiom.current_user_id()
        AND m.role IN ('admin', 'auditor')
        AND m.revoked_at IS NULL
    )
  );

RESET ROLE;

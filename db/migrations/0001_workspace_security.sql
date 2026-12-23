DO $$ BEGIN
  CREATE ROLE axiom_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE ROLE axiom_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE SCHEMA IF NOT EXISTS axiom AUTHORIZATION axiom_owner;
GRANT USAGE ON SCHEMA axiom TO axiom_app;
SET ROLE axiom_owner;

CREATE TABLE axiom.users (
  id uuid PRIMARY KEY,
  issuer text NOT NULL CHECK (length(issuer) BETWEEN 1 AND 500),
  subject text NOT NULL CHECK (length(subject) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  disabled_at timestamptz,
  UNIQUE (issuer, subject)
);
CREATE TABLE axiom.workspaces (
  id uuid PRIMARY KEY,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE axiom.memberships (
  workspace_id uuid NOT NULL REFERENCES axiom.workspaces(id),
  user_id uuid NOT NULL REFERENCES axiom.users(id),
  role text NOT NULL CHECK (role IN ('admin','operator','auditor')),
  revoked_at timestamptz,
  PRIMARY KEY (workspace_id, user_id)
);

CREATE FUNCTION axiom.current_user_id() RETURNS uuid
LANGUAGE sql STABLE PARALLEL SAFE
AS $$ SELECT NULLIF(current_setting('axiom.user_id', true), '')::uuid $$;

ALTER TABLE axiom.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE axiom.users FORCE ROW LEVEL SECURITY;
CREATE POLICY users_self_read ON axiom.users FOR SELECT TO axiom_app USING (id = axiom.current_user_id() AND disabled_at IS NULL);
ALTER TABLE axiom.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE axiom.workspaces FORCE ROW LEVEL SECURITY;
CREATE POLICY workspace_member_read ON axiom.workspaces FOR SELECT TO axiom_app
  USING (id = NULLIF(current_setting('axiom.workspace_id', true), '')::uuid
    AND EXISTS (SELECT 1 FROM axiom.memberships m WHERE m.workspace_id = id AND m.user_id = axiom.current_user_id() AND m.revoked_at IS NULL));
ALTER TABLE axiom.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE axiom.memberships FORCE ROW LEVEL SECURITY;
CREATE POLICY membership_self_read ON axiom.memberships FOR SELECT TO axiom_app
  USING (user_id = axiom.current_user_id() AND revoked_at IS NULL);

GRANT SELECT ON axiom.users, axiom.workspaces, axiom.memberships TO axiom_app;
GRANT EXECUTE ON FUNCTION axiom.current_user_id() TO axiom_app;
RESET ROLE;

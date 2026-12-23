-- Remove ambient or inherited object permissions before granting the runtime
-- role its explicit read-only access. The login role must SET ROLE axiom_app.
REVOKE ALL ON SCHEMA axiom FROM PUBLIC;
GRANT USAGE ON SCHEMA axiom TO axiom_app;

REVOKE ALL ON ALL TABLES IN SCHEMA axiom FROM PUBLIC, axiom_app;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA axiom FROM PUBLIC, axiom_app;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA axiom FROM PUBLIC, axiom_app;
GRANT SELECT ON axiom.users, axiom.workspaces, axiom.memberships TO axiom_app;
GRANT EXECUTE ON FUNCTION axiom.current_user_id() TO axiom_app;

ALTER DEFAULT PRIVILEGES FOR ROLE axiom_owner
  REVOKE ALL ON TABLES FROM PUBLIC, axiom_app;
ALTER DEFAULT PRIVILEGES FOR ROLE axiom_owner
  REVOKE ALL ON SEQUENCES FROM PUBLIC, axiom_app;
ALTER DEFAULT PRIVILEGES FOR ROLE axiom_owner
  REVOKE ALL ON FUNCTIONS FROM PUBLIC, axiom_app;

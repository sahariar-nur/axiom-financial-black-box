SET ROLE axiom_owner;

-- Migration 0010 recreated this constraint after its policy changes but omitted
-- the one-time recovery audit action. Restore the approved action explicitly.
ALTER TABLE axiom.audit_events DROP CONSTRAINT audit_events_action_check;
ALTER TABLE axiom.audit_events ADD CONSTRAINT audit_events_action_check
  CHECK (action IN (
    'workspace.name.updated',
    'agent.registered', 'agent.details.updated', 'agent.status.changed',
    'agent.credential.issued', 'agent.credential.revoked', 'agent.credential.rotated',
    'policy.version.activated', 'policy.deactivated', 'commitment.created',
    'anchor.submitted', 'anchor.submission_unknown', 'anchor.verified',
    'anchor.verification_unavailable', 'anchor.failed', 'anchor.recovery.authorized'
  ));

RESET ROLE;

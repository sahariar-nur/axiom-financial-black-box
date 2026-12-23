SET ROLE axiom_owner;

-- Migration 0012 intended to derive generation 1 from the preserved recovery
-- audit. Reconcile the exact approved outbox if that derived field was left at
-- its default, preserving the append-only attempt and audit history.
ALTER TABLE axiom.anchor_outbox DISABLE ROW LEVEL SECURITY;
ALTER TABLE axiom.anchor_outbox_attempts DISABLE ROW LEVEL SECURITY;
ALTER TABLE axiom.anchor_outbox DISABLE TRIGGER anchor_outbox_transition_guard;
UPDATE axiom.anchor_outbox o
SET recovery_generation = 1
WHERE o.id = '72e4196c-c193-4190-986f-0d24b416f9c7'::uuid
  AND o.recovery_generation = 0
  AND EXISTS (
    SELECT 1 FROM axiom.anchor_outbox_attempts a
    WHERE a.workspace_id = o.workspace_id
      AND a.outbox_id = o.id
      AND a.outcome = 'recovery_authorized'
      AND a.external_transaction_id = 'b5c45c41444fab0986383d72213d948938bfd16a0e8a6af1dc1ae152a905c0e6'
  );
ALTER TABLE axiom.anchor_outbox_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE axiom.anchor_outbox_attempts FORCE ROW LEVEL SECURITY;
ALTER TABLE axiom.anchor_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE axiom.anchor_outbox FORCE ROW LEVEL SECURITY;
ALTER TABLE axiom.anchor_outbox ENABLE TRIGGER anchor_outbox_transition_guard;
RESET ROLE;

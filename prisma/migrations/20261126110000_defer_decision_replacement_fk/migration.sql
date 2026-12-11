-- A replacement must still exist at commit, but a workspace cascade may remove
-- both decisions and their replacement relationship within one transaction.
ALTER TABLE "DecisionReplacement"
  ALTER CONSTRAINT "DecisionReplacement_replacementId_workspaceId_fkey"
  DEFERRABLE INITIALLY DEFERRED;

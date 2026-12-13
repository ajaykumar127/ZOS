-- An account targeted by an unsuccessful sign-in is separate from the unverified actor.
-- Historical anonymous events remain unassociated: their submitted usernames were not stored.
ALTER TABLE audit_events ADD COLUMN subject_account_id TEXT REFERENCES users(id);
CREATE INDEX audit_subject_sequence ON audit_events(subject_account_id, sequence DESC)
  WHERE subject_account_id IS NOT NULL;

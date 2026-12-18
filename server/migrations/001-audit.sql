CREATE TABLE users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
) STRICT;
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL REFERENCES users(id),
  started_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
) STRICT;
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE TABLE audit_events (
  sequence INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  actor_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_type TEXT NOT NULL,
  session_id TEXT,
  client_event_id TEXT,
  payload_hash TEXT,
  recorded_at TEXT NOT NULL,
  client_occurred_at TEXT,
  action TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('access','changes','activity')),
  operations TEXT NOT NULL CHECK(operations IN ('global','europe','latam')),
  outcome TEXT NOT NULL CHECK(outcome IN ('applied','blocked','pending','nochange')),
  provenance TEXT NOT NULL CHECK(provenance IN ('server-observed','browser-reported')),
  event_json TEXT NOT NULL,
  UNIQUE(actor_id, client_event_id)
) STRICT;
CREATE INDEX audit_actor_sequence ON audit_events(actor_id, sequence DESC);
CREATE INDEX audit_actor_kind_sequence ON audit_events(actor_id, kind, sequence DESC);
CREATE INDEX audit_actor_operations_sequence ON audit_events(actor_id, operations, sequence DESC);
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit_events BEGIN
  SELECT RAISE(ABORT, 'Audit events cannot be updated through the application schema');
END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit_events BEGIN
  SELECT RAISE(ABORT, 'Audit events cannot be deleted through the application schema');
END;

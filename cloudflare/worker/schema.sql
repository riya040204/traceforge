CREATE TABLE IF NOT EXISTS experiment_state (
  id TEXT PRIMARY KEY CHECK (id = 'current'),
  active INTEGER NOT NULL DEFAULT 0,
  delay_ms INTEGER NOT NULL DEFAULT 500,
  expires_at INTEGER,
  started_at TEXT
);

INSERT OR IGNORE INTO experiment_state (id, active, delay_ms)
VALUES ('current', 0, 500);

CREATE TABLE IF NOT EXISTS samples (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  trace_id TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  latency_ms REAL NOT NULL,
  injected_ms INTEGER NOT NULL DEFAULT 0,
  status_code INTEGER NOT NULL DEFAULT 200,
  at TEXT NOT NULL,
  experiment_active INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_samples_at ON samples(at);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,
  message TEXT NOT NULL,
  extra_json TEXT,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_at ON events(at);

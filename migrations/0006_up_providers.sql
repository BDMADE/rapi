-- 0006_up_providers.sql
-- Persistent Users & Permissions OAuth / Email provider configurations.

CREATE TABLE IF NOT EXISTS up_providers (
    provider TEXT PRIMARY KEY NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 0,
    client_id TEXT NOT NULL DEFAULT '',
    client_secret TEXT NOT NULL DEFAULT '',
    jwks_url TEXT NOT NULL DEFAULT '',
    subdomain TEXT NOT NULL DEFAULT '',
    callback_url TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

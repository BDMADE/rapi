-- 0009_admin_sso.sql
-- Admin Single Sign-On (SSO) provider configurations (Google & GitHub).

CREATE TABLE IF NOT EXISTS admin_sso_providers (
    provider TEXT PRIMARY KEY NOT NULL CHECK (provider IN ('google', 'github')),
    enabled INTEGER NOT NULL DEFAULT 0,
    client_id TEXT NOT NULL DEFAULT '',
    client_secret TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

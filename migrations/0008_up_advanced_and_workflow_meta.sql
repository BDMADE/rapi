-- 0008_up_advanced_and_workflow_meta.sql
-- Persistent Users & Permissions Advanced settings and Review Workflow metadata.

CREATE TABLE IF NOT EXISTS up_advanced_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    default_role_id TEXT NOT NULL DEFAULT 'urole_authenticated',
    unique_email INTEGER NOT NULL DEFAULT 1,
    allow_register INTEGER NOT NULL DEFAULT 1,
    email_reset_password TEXT NOT NULL DEFAULT '',
    email_confirmation INTEGER NOT NULL DEFAULT 0,
    email_confirmation_redirection TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS workflow_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    name TEXT NOT NULL DEFAULT 'New workflow',
    content_types_json TEXT NOT NULL DEFAULT '[]',
    required_stage_id TEXT,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

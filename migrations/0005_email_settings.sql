-- 0005_email_settings.sql
-- Persistent Email Plugin configuration editable from Admin Settings UI.

CREATE TABLE IF NOT EXISTS email_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    default_sender_name TEXT NOT NULL DEFAULT 'Strapi',
    default_sender_email TEXT NOT NULL DEFAULT 'no-reply@strapi.io',
    default_reply_to TEXT NOT NULL DEFAULT '',
    provider TEXT NOT NULL DEFAULT 'sendmail',
    smtp_host TEXT,
    smtp_port INTEGER NOT NULL DEFAULT 587,
    smtp_username TEXT,
    smtp_password TEXT,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Add per-user Experience preferences to admin_users
ALTER TABLE admin_users ADD COLUMN interface_language TEXT NOT NULL DEFAULT 'en';
ALTER TABLE admin_users ADD COLUMN interface_mode TEXT NOT NULL DEFAULT 'light';

-- 0007_email_templates_v2.sql
-- Align Users & Permissions Email Templates with Strapi v5 schema and support custom DB templates.

ALTER TABLE email_templates ADD COLUMN name TEXT NOT NULL DEFAULT '';
ALTER TABLE email_templates ADD COLUMN shipper_name TEXT NOT NULL DEFAULT 'Administration Panel';
ALTER TABLE email_templates ADD COLUMN shipper_email TEXT NOT NULL DEFAULT 'no-reply@strapi.io';
ALTER TABLE email_templates ADD COLUMN response_email TEXT NOT NULL DEFAULT '';
ALTER TABLE email_templates ADD COLUMN icon TEXT NOT NULL DEFAULT 'mail';
ALTER TABLE email_templates ADD COLUMN is_system INTEGER NOT NULL DEFAULT 0;
ALTER TABLE email_templates ADD COLUMN created_at TEXT NOT NULL DEFAULT '2026-01-01T00:00:00.000Z';

-- Remove legacy unedited 'welcome' seed so default list matches Strapi's exact 2 fixed templates
DELETE FROM email_templates
WHERE id = 'tpl_welcome'
  AND code = 'welcome'
  AND subject = 'Welcome to RAPI';

-- Synchronize fixed 'Reset password' template to match Strapi v5 defaults
INSERT INTO email_templates (
    id, code, name, shipper_name, shipper_email, response_email,
    subject, html_body, text_body, icon, is_system
) VALUES (
    'tpl_reset_password',
    'reset_password',
    'Reset password',
    'Administration Panel',
    'no-reply@strapi.io',
    '',
    'Reset password',
    '<p>We heard that you lost your password. Sorry about that!</p>' || char(10) || char(10) ||
    '<p>But don’t worry! You can use the following link to reset your password:</p>' || char(10) ||
    '<p><%= URL %>?code=<%= TOKEN %></p>' || char(10) || char(10) ||
    '<p>Thanks.</p>',
    'We heard that you lost your password. Sorry about that!' || char(10) || char(10) ||
    'But don''t worry! You can use the following link to reset your password:' || char(10) ||
    '<%= URL %>?code=<%= TOKEN %>' || char(10) || char(10) ||
    'Thanks.',
    'refresh',
    1
)
ON CONFLICT(code) DO UPDATE SET
    name = 'Reset password',
    shipper_name = CASE WHEN email_templates.shipper_name = '' THEN 'Administration Panel' ELSE email_templates.shipper_name END,
    shipper_email = CASE WHEN email_templates.shipper_email = '' THEN 'no-reply@strapi.io' ELSE email_templates.shipper_email END,
    subject = CASE
        WHEN email_templates.subject = 'Reset your password' THEN 'Reset password'
        ELSE email_templates.subject
    END,
    html_body = CASE
        WHEN email_templates.html_body LIKE '%Use the reset code below%' THEN excluded.html_body
        ELSE email_templates.html_body
    END,
    text_body = CASE
        WHEN email_templates.text_body LIKE '%use this reset code%' THEN excluded.text_body
        ELSE email_templates.text_body
    END,
    icon = 'refresh',
    is_system = 1;

-- Seed fixed 'Email address confirmation' template to match Strapi v5 defaults
INSERT INTO email_templates (
    id, code, name, shipper_name, shipper_email, response_email,
    subject, html_body, text_body, icon, is_system
) VALUES (
    'tpl_email_confirmation',
    'email_confirmation',
    'Email address confirmation',
    'Administration Panel',
    'no-reply@strapi.io',
    '',
    'Account confirmation',
    '<p>Thank you for registering!</p>' || char(10) || char(10) ||
    '<p>You have to confirm your email address. Please click on the link below.</p>' || char(10) || char(10) ||
    '<p><%= URL %>?confirmation=<%= CODE %></p>' || char(10) || char(10) ||
    '<p>Thanks.</p>',
    'Thank you for registering!' || char(10) || char(10) ||
    'You have to confirm your email address. Please click on the link below.' || char(10) || char(10) ||
    '<%= URL %>?confirmation=<%= CODE %>' || char(10) || char(10) ||
    'Thanks.',
    'check',
    1
)
ON CONFLICT(code) DO UPDATE SET
    name = CASE WHEN email_templates.name = '' THEN 'Email address confirmation' ELSE email_templates.name END,
    icon = 'check',
    is_system = 1;

-- Backfill display name on any pre-existing custom templates
UPDATE email_templates
SET name = code
WHERE name = '';

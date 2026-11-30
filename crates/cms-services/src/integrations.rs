use crate::auth::{
    hash_password, random_hex_32, sha256_hex, validate_email, validate_password, verify_password,
    AuthService,
};
use crate::content::ContentService;
use crate::governance::{CreateLocaleInput, GovernanceService};
use crate::schema::SchemaService;
use chrono::{Duration as ChronoDuration, Utc};
use cms_core::{
    sanitize_csv_cell, validate_webhook_url, AdminSsoProviderDto, ApiError, ApiResult, AppConfig,
    AuthProviderConfigDto, AuthTokenResponse, ContentKind, ContentTypeSchema,
    DataTransferSummaryDto, DocumentQuery, DocumentStatus, EmailOutboxDto,
    EmailSettingsStatusDto, EmailTemplateDto, EndUserAuthResponse, EndUserDto, FieldDefinition,
    FieldType, FieldValidation, JobMessage, PopulateSpec, PublicSsoProviderDto, QueueBackend,
    UpAdvancedSettingsDto, UserRoleDto, WebhookDeliveryDto, WebhookDto, WorkflowConfigDto,
    SUPPORTED_WEBHOOK_EVENTS,
};
use cms_db::{
    CreateEmailTemplateRecord, EmailSettingsRecord, IntegrationsRepository,
    RecordEmailOutboxInput, RecordWebhookDeliveryInput, UpdateEmailTemplateRecord,
    UpsertEmailSettingsRecord,
};
use hmac::{Hmac, Mac};
use lettre::message::{header::ContentType, Mailbox, MultiPart, SinglePart};
use lettre::transport::smtp::authentication::Credentials;
use lettre::{AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor};
use serde::{Deserialize, Serialize};
use sha2::Sha256;
use std::collections::BTreeMap;
use std::sync::Arc;
use std::time::{Duration, Instant};

type HmacSha256 = Hmac<Sha256>;

// ============================================================================
// Input DTOs
// ============================================================================

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EndUserRegisterInput {
    pub username: String,
    pub email: String,
    pub password: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EndUserLoginInput {
    pub identifier: String,
    pub password: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ForgotPasswordInput {
    pub email: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResetPasswordInput {
    pub code: String,
    pub password: String,
    pub password_confirmation: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AdminCreateEndUserInput {
    pub username: String,
    pub email: String,
    pub password: String,
    #[serde(default = "default_auth_role")]
    pub role_id: String,
    #[serde(default = "default_true")]
    pub confirmed: bool,
    #[serde(default)]
    pub blocked: bool,
}

fn default_auth_role() -> String {
    "urole_authenticated".to_string()
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AdminUpdateEndUserInput {
    pub blocked: Option<bool>,
    pub confirmed: Option<bool>,
    pub role_id: Option<String>,
    pub password: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertUserRoleInput {
    pub name: String,
    pub description: String,
    #[serde(default)]
    pub permissions: Option<Vec<cms_core::PermissionRule>>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateAuthProviderInput {
    pub enabled: bool,
    #[serde(default)]
    pub client_id: String,
    #[serde(default)]
    pub client_secret: String,
    #[serde(default)]
    pub jwks_url: String,
    #[serde(default)]
    pub subdomain: String,
    #[serde(default)]
    pub callback_url: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateUpAdvancedSettingsInput {
    pub default_role_id: String,
    pub unique_email: bool,
    pub allow_register: bool,
    #[serde(default)]
    pub email_reset_password: String,
    pub email_confirmation: bool,
    #[serde(default)]
    pub email_confirmation_redirection: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateWorkflowConfigInput {
    pub name: String,
    #[serde(default)]
    pub content_types: Vec<String>,
    #[serde(default)]
    pub required_stage_id: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateAdminSsoProviderInput {
    pub enabled: bool,
    #[serde(default)]
    pub client_id: String,
    #[serde(default)]
    pub client_secret: Option<String>,
}

const BUILTIN_UP_PROVIDER_KEYS: &[&str] = &[
    "auth0",
    "cas",
    "cognito",
    "discord",
    "email",
    "facebook",
    "github",
    "google",
    "instagram",
    "keycloak",
    "linkedin",
    "microsoft",
    "patreon",
    "reddit",
    "twitch",
    "twitter",
    "vk",
];

fn default_up_provider_dto(key: &str) -> AuthProviderConfigDto {
    let subdomain = match key {
        "auth0" => "my-tenant.eu",
        "cas" => "my.subdomain.com/cas",
        "cognito" => "my.subdomain.com",
        "keycloak" => "localhost:8080/auth/realms/master",
        _ => "",
    };
    let callback_url = if key == "email" {
        String::new()
    } else {
        format!("api/auth/{key}/callback")
    };
    AuthProviderConfigDto {
        key: key.to_string(),
        enabled: key == "email",
        client_id: String::new(),
        client_secret: String::new(),
        jwks_url: String::new(),
        subdomain: subdomain.to_string(),
        callback_url,
        updated_at: None,
    }
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateWebhookInput {
    pub name: String,
    pub url: String,
    #[serde(default)]
    pub headers: BTreeMap<String, String>,
    pub events: Vec<String>,
    pub secret: Option<String>,
    #[serde(default = "default_true")]
    pub is_enabled: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateWebhookInput {
    pub name: Option<String>,
    pub url: Option<String>,
    pub headers: Option<BTreeMap<String, String>>,
    pub events: Option<Vec<String>>,
    pub secret: Option<Option<String>>,
    pub is_enabled: Option<bool>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateEmailTemplateInput {
    pub name: String,
    #[serde(default)]
    pub code: Option<String>,
    #[serde(default)]
    pub shipper_name: String,
    #[serde(default)]
    pub shipper_email: String,
    #[serde(default)]
    pub response_email: String,
    pub subject: String,
    pub html_body: String,
    #[serde(default)]
    pub text_body: Option<String>,
    #[serde(default)]
    pub icon: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertEmailTemplateInput {
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub shipper_name: Option<String>,
    #[serde(default)]
    pub shipper_email: Option<String>,
    #[serde(default)]
    pub response_email: Option<String>,
    pub subject: String,
    pub html_body: String,
    #[serde(default)]
    pub text_body: String,
    #[serde(default)]
    pub icon: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SendTestEmailInput {
    pub to: String,
    #[serde(default)]
    pub subject: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateEmailSettingsInput {
    #[serde(default)]
    pub default_sender_name: String,
    pub default_sender_email: String,
    #[serde(default)]
    pub default_reply_to: String,
    pub provider: String,
    #[serde(default)]
    pub smtp_host: Option<String>,
    #[serde(default)]
    pub smtp_port: Option<u16>,
    #[serde(default)]
    pub smtp_username: Option<String>,
    #[serde(default)]
    pub smtp_password: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlatformBundleDto {
    pub version: String,
    pub exported_at: String,
    pub locales: Vec<cms_core::LocaleDto>,
    pub schemas: Vec<ContentTypeSchema>,
    pub documents: Vec<ExportedDocumentItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportedDocumentItem {
    pub content_type_uid: String,
    pub document_id: String,
    pub locale: String,
    pub status: String,
    pub data: serde_json::Map<String, serde_json::Value>,
}

#[derive(Clone)]
pub struct IntegrationsService {
    repo: IntegrationsRepository,
    config: Arc<AppConfig>,
    auth: AuthService,
    schema: SchemaService,
    content: ContentService,
    governance: GovernanceService,
    queue: Arc<dyn QueueBackend>,
    http_client: reqwest::Client,
}

impl IntegrationsService {
    #[allow(clippy::too_many_arguments)]
    pub fn new(
        repo: IntegrationsRepository,
        config: Arc<AppConfig>,
        auth: AuthService,
        schema: SchemaService,
        content: ContentService,
        governance: GovernanceService,
        queue: Arc<dyn QueueBackend>,
    ) -> Self {
        let http_client = reqwest::Client::builder()
            .timeout(Duration::from_secs(10))
            .redirect(reqwest::redirect::Policy::none()) // Prevent HTTP redirect SSRF bypass!
            .user_agent("RAPI-Webhook/0.1")
            .build()
            .unwrap_or_default();

        Self {
            repo,
            config,
            auth,
            schema,
            content,
            governance,
            queue,
            http_client,
        }
    }

    // =========================================================================
    // 1. End-User Auth (`/api/auth/local/*`) & Admin User-Permissions Management
    // =========================================================================

    pub async fn register_end_user(
        &self,
        input: EndUserRegisterInput,
    ) -> ApiResult<EndUserAuthResponse> {
        self.ensure_email_provider_enabled().await?;
        let adv = self.get_up_advanced_settings().await?;
        if !adv.allow_register {
            return Err(ApiError::Forbidden(
                "Register action is currently disabled.".into(),
            ));
        }
        validate_username(&input.username)?;
        validate_email(&input.email)?;
        validate_password(&input.password)?;

        let pw_hash = hash_password(&input.password)?;
        let role_id = if self.repo.user_role_exists(&adv.default_role_id).await? {
            adv.default_role_id.as_str()
        } else {
            "urole_authenticated"
        };
        let confirmed = !adv.email_confirmation;
        let user = self
            .repo
            .create_end_user(
                input.username.trim(),
                input.email.trim(),
                &pw_hash,
                role_id,
                confirmed,
                false,
            )
            .await?;

        let jwt = self.auth.issue_end_user_jwt(&user.id, &user.email)?;

        // Enqueue welcome email asynchronously via `rapi:jobs:email`
        let _ = self
            .queue
            .enqueue(JobMessage::new(
                "rapi:jobs:email",
                serde_json::json!({
                    "templateCode": "welcome",
                    "to": user.email,
                    "vars": {
                        "username": user.username,
                        "email": user.email,
                    }
                }),
            ))
            .await;

        Ok(EndUserAuthResponse { jwt, user })
    }

    pub async fn login_end_user(
        &self,
        input: EndUserLoginInput,
    ) -> ApiResult<EndUserAuthResponse> {
        self.ensure_email_provider_enabled().await?;
        let Some(rec) = self
            .repo
            .find_end_user_by_identifier(&input.identifier)
            .await?
        else {
            return Err(ApiError::BadRequest("Invalid identifier or password".into()));
        };

        if !verify_password(&input.password, &rec.password_hash)? {
            return Err(ApiError::BadRequest("Invalid identifier or password".into()));
        }
        if rec.blocked {
            return Err(ApiError::Forbidden(
                "Your account has been blocked by an administrator".into(),
            ));
        }
        if !rec.confirmed {
            return Err(ApiError::Forbidden(
                "Your account email address is not confirmed".into(),
            ));
        }

        let dto = rec.into_dto();
        let jwt = self.auth.issue_end_user_jwt(&dto.id, &dto.email)?;
        Ok(EndUserAuthResponse { jwt, user: dto })
    }

    /// Generates a single-use SHA-256 hashed reset token (1h TTL) and sends the `reset_password` email.
    /// Always succeeds silently for unknown/blocked emails to prevent account enumeration.
    pub async fn forgot_end_user_password(&self, input: ForgotPasswordInput) -> ApiResult<()> {
        validate_email(&input.email)?;
        let Some(rec) = self.repo.find_end_user_by_identifier(&input.email).await? else {
            return Ok(());
        };
        if rec.blocked {
            return Ok(());
        }

        let raw_code = random_hex_32();
        let token_hash = sha256_hex(&raw_code);
        let expires_at = (Utc::now() + ChronoDuration::hours(1))
            .to_rfc3339_opts(chrono::SecondsFormat::Millis, true);

        self.repo
            .store_end_user_reset_token(&rec.id, &token_hash, &expires_at)
            .await?;

        let adv = self.get_up_advanced_settings().await?;
        let reset_base = if !adv.email_reset_password.trim().is_empty() {
            adv.email_reset_password.trim().to_string()
        } else {
            format!("{}/reset-password", self.config.public_url.trim_end_matches('/'))
        };

        let mut vars = BTreeMap::new();
        vars.insert("URL".to_string(), reset_base);
        vars.insert("TOKEN".to_string(), raw_code.clone());
        vars.insert("CODE".to_string(), raw_code.clone());
        vars.insert("username".to_string(), rec.username);
        vars.insert("email".to_string(), rec.email.clone());
        vars.insert("code".to_string(), raw_code);

        self.send_templated_email("reset_password", &rec.email, &vars)
            .await?;
        Ok(())
    }

    pub async fn reset_end_user_password(
        &self,
        input: ResetPasswordInput,
    ) -> ApiResult<EndUserAuthResponse> {
        if input.code.trim().is_empty() {
            return Err(ApiError::Validation {
                message: "Reset code is required".into(),
                details: serde_json::json!({ "field": "code" }),
            });
        }
        if input.password != input.password_confirmation {
            return Err(ApiError::Validation {
                message: "Passwords do not match".into(),
                details: serde_json::json!({ "field": "passwordConfirmation" }),
            });
        }
        validate_password(&input.password)?;

        let code_hash = sha256_hex(input.code.trim());
        let now_iso = Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
        let new_pw_hash = hash_password(&input.password)?;

        let user = self
            .repo
            .consume_end_user_reset_token(&code_hash, &now_iso, &new_pw_hash)
            .await?;
        let jwt = self.auth.issue_end_user_jwt(&user.id, &user.email)?;
        Ok(EndUserAuthResponse { jwt, user })
    }

    pub async fn get_end_user_me(&self, user_id: &str) -> ApiResult<EndUserDto> {
        self.repo
            .find_end_user_by_id(user_id)
            .await?
            .map(|r| r.into_dto())
            .ok_or_else(|| ApiError::NotFound("End user not found".into()))
    }

    pub async fn list_end_users(&self) -> ApiResult<Vec<EndUserDto>> {
        self.repo.list_end_users().await
    }

    pub async fn create_end_user_admin(
        &self,
        input: AdminCreateEndUserInput,
    ) -> ApiResult<EndUserDto> {
        validate_username(&input.username)?;
        validate_email(&input.email)?;
        validate_password(&input.password)?;
        if !self.repo.user_role_exists(&input.role_id).await? {
            return Err(ApiError::BadRequest(format!(
                "User role '{}' does not exist",
                input.role_id
            )));
        }
        let pw_hash = hash_password(&input.password)?;
        self.repo
            .create_end_user(
                input.username.trim(),
                input.email.trim(),
                &pw_hash,
                &input.role_id,
                input.confirmed,
                input.blocked,
            )
            .await
    }

    pub async fn update_end_user_admin(
        &self,
        id: &str,
        input: AdminUpdateEndUserInput,
    ) -> ApiResult<EndUserDto> {
        let pw_hash = if let Some(pw) = input.password.as_deref().filter(|s| !s.is_empty()) {
            validate_password(pw)?;
            Some(hash_password(pw)?)
        } else {
            None
        };
        self.repo
            .update_end_user(
                id,
                input.blocked,
                input.confirmed,
                input.role_id.as_deref(),
                pw_hash.as_deref(),
            )
            .await
    }

    pub async fn delete_end_user_admin(&self, id: &str) -> ApiResult<()> {
        self.repo.delete_end_user(id).await
    }

    pub async fn list_user_roles(&self) -> ApiResult<Vec<UserRoleDto>> {
        self.repo.list_user_roles().await
    }

    pub async fn create_user_role(&self, input: UpsertUserRoleInput) -> ApiResult<UserRoleDto> {
        let name = input.name.trim();
        if name.is_empty() || name.len() > 80 {
            return Err(ApiError::Validation {
                message: "Role name must be between 1 and 80 characters".into(),
                details: serde_json::json!({ "field": "name" }),
            });
        }
        let description = input.description.trim();
        if description.is_empty() || description.len() > 500 {
            return Err(ApiError::Validation {
                message: "Role description is required (up to 500 characters)".into(),
                details: serde_json::json!({ "field": "description" }),
            });
        }

        let mut slug = String::with_capacity(name.len());
        let mut prev_underscore = false;
        for ch in name.chars() {
            if ch.is_ascii_alphanumeric() {
                slug.push(ch.to_ascii_lowercase());
                prev_underscore = false;
            } else if !prev_underscore && !slug.is_empty() {
                slug.push('_');
                prev_underscore = true;
            }
        }
        let slug = slug.trim_end_matches('_');
        let role_type = if slug.is_empty() || slug == "authenticated" || slug == "public" {
            format!("custom_{}", &random_hex_32()[..8])
        } else {
            slug.to_string()
        };

        let created = self
            .repo
            .create_user_role(&role_type, name, description)
            .await?;

        if let Some(perms) = input.permissions {
            self.auth
                .update_user_role_permissions(&created.id, &perms)
                .await?;
        }

        Ok(created)
    }

    pub async fn update_user_role(
        &self,
        id: &str,
        input: UpsertUserRoleInput,
    ) -> ApiResult<UserRoleDto> {
        let name = input.name.trim();
        if name.is_empty() || name.len() > 80 {
            return Err(ApiError::Validation {
                message: "Role name must be between 1 and 80 characters".into(),
                details: serde_json::json!({ "field": "name" }),
            });
        }
        let description = input.description.trim();
        if description.is_empty() || description.len() > 500 {
            return Err(ApiError::Validation {
                message: "Role description is required (up to 500 characters)".into(),
                details: serde_json::json!({ "field": "description" }),
            });
        }

        let updated = self.repo.update_user_role(id, name, description).await?;

        if let Some(perms) = input.permissions {
            self.auth.update_user_role_permissions(id, &perms).await?;
        }

        Ok(updated)
    }

    pub async fn delete_user_role(&self, id: &str) -> ApiResult<()> {
        self.repo.delete_user_role(id).await
    }

    async fn ensure_email_provider_enabled(&self) -> ApiResult<()> {
        if let Some(cfg) = self.repo.get_up_provider("email").await? {
            if !cfg.enabled {
                return Err(ApiError::BadRequest("This provider is disabled.".into()));
            }
        }
        Ok(())
    }

    pub async fn list_auth_providers(&self) -> ApiResult<Vec<AuthProviderConfigDto>> {
        let saved = self.repo.list_up_providers().await?;
        let mut saved_map = BTreeMap::new();
        for item in saved {
            saved_map.insert(item.key.clone(), item);
        }

        let mut out = Vec::with_capacity(BUILTIN_UP_PROVIDER_KEYS.len());
        for &key in BUILTIN_UP_PROVIDER_KEYS {
            if let Some(found) = saved_map.remove(key) {
                out.push(found);
            } else {
                out.push(default_up_provider_dto(key));
            }
        }
        Ok(out)
    }

    pub async fn update_auth_provider(
        &self,
        raw_key: &str,
        input: UpdateAuthProviderInput,
    ) -> ApiResult<AuthProviderConfigDto> {
        let key = raw_key.trim().to_ascii_lowercase();
        if !BUILTIN_UP_PROVIDER_KEYS.contains(&key.as_str()) {
            return Err(ApiError::NotFound(format!(
                "Auth provider '{key}' is not supported"
            )));
        }

        let client_id = input.client_id.trim().to_string();
        let client_secret = input.client_secret.trim().to_string();
        let jwks_url = input.jwks_url.trim().to_string();
        let subdomain = input.subdomain.trim().to_string();
        let callback_url = input.callback_url.trim().to_string();

        if input.enabled && key != "email" {
            if client_id.is_empty() {
                return Err(ApiError::Validation {
                    message: "Client ID is required when enabling this provider.".into(),
                    details: serde_json::json!({ "field": "clientId" }),
                });
            }
            if client_secret.is_empty() {
                return Err(ApiError::Validation {
                    message: "Client Secret is required when enabling this provider.".into(),
                    details: serde_json::json!({ "field": "clientSecret" }),
                });
            }
            if matches!(key.as_str(), "auth0" | "cas" | "cognito" | "keycloak")
                && subdomain.is_empty()
            {
                return Err(ApiError::Validation {
                    message: "Host URI (Subdomain) is required.".into(),
                    details: serde_json::json!({ "field": "subdomain" }),
                });
            }
            let valid_redirect = (callback_url.starts_with("http://")
                || callback_url.starts_with("https://"))
                && callback_url.len() > 8
                && !callback_url.chars().any(char::is_whitespace);
            if !valid_redirect {
                return Err(ApiError::Validation {
                    message: "The value does not match the regex.".into(),
                    details: serde_json::json!({ "field": "callbackUrl" }),
                });
            }
        }

        self.repo
            .upsert_up_provider(&AuthProviderConfigDto {
                key,
                enabled: input.enabled,
                client_id,
                client_secret,
                jwks_url,
                subdomain,
                callback_url,
                updated_at: None,
            })
            .await
    }

    pub async fn get_up_advanced_settings(&self) -> ApiResult<UpAdvancedSettingsDto> {
        if let Some(saved) = self.repo.get_up_advanced_settings().await? {
            return Ok(saved);
        }
        Ok(UpAdvancedSettingsDto {
            default_role_id: "urole_authenticated".to_string(),
            unique_email: true,
            allow_register: true,
            email_reset_password: String::new(),
            email_confirmation: false,
            email_confirmation_redirection: String::new(),
            updated_at: None,
        })
    }

    pub async fn update_up_advanced_settings(
        &self,
        input: UpdateUpAdvancedSettingsInput,
    ) -> ApiResult<UpAdvancedSettingsDto> {
        let role_id = input.default_role_id.trim().to_string();
        if !self.repo.user_role_exists(&role_id).await? {
            return Err(ApiError::Validation {
                message: format!("Default role '{role_id}' does not exist"),
                details: serde_json::json!({ "field": "defaultRoleId" }),
            });
        }

        let reset_url = input.email_reset_password.trim().to_string();
        if !reset_url.is_empty()
            && !(reset_url.starts_with("http://") || reset_url.starts_with("https://"))
        {
            return Err(ApiError::Validation {
                message: "Reset password page must start with http:// or https://".into(),
                details: serde_json::json!({ "field": "emailResetPassword" }),
            });
        }

        let redirect_url = input.email_confirmation_redirection.trim().to_string();
        if input.email_confirmation
            && !redirect_url.is_empty()
            && !(redirect_url.starts_with("http://") || redirect_url.starts_with("https://"))
        {
            return Err(ApiError::Validation {
                message: "Redirection url must start with http:// or https://".into(),
                details: serde_json::json!({ "field": "emailConfirmationRedirection" }),
            });
        }

        self.repo
            .upsert_up_advanced_settings(&UpAdvancedSettingsDto {
                default_role_id: role_id,
                unique_email: input.unique_email,
                allow_register: input.allow_register,
                email_reset_password: reset_url,
                email_confirmation: input.email_confirmation,
                email_confirmation_redirection: redirect_url,
                updated_at: None,
            })
            .await
    }

    pub async fn get_workflow_config(&self) -> ApiResult<WorkflowConfigDto> {
        if let Some(saved) = self.repo.get_workflow_config().await? {
            return Ok(saved);
        }
        let stages = self.governance.list_workflow_stages().await?;
        let gate_stage = stages.iter().find(|s| s.require_for_publish).map(|s| s.id.clone());
        Ok(WorkflowConfigDto {
            name: "New workflow".to_string(),
            content_types: vec![],
            required_stage_id: gate_stage,
            updated_at: None,
        })
    }

    pub async fn update_workflow_config(
        &self,
        input: UpdateWorkflowConfigInput,
    ) -> ApiResult<WorkflowConfigDto> {
        let name = input.name.trim().to_string();
        if name.is_empty() || name.len() > 120 {
            return Err(ApiError::Validation {
                message: "Workflow name is required (1..120 characters)".into(),
                details: serde_json::json!({ "field": "name" }),
            });
        }

        let req_stage = input
            .required_stage_id
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());

        // Synchronize `require_for_publish` across workflow_stages
        let stages = self.governance.list_workflow_stages().await?;
        for st in stages {
            let should_require = req_stage.as_deref() == Some(st.id.as_str());
            if st.require_for_publish != should_require {
                let _ = self
                    .governance
                    .update_workflow_stage(
                        &st.id,
                        crate::governance::UpdateWorkflowStageInput {
                            name: None,
                            color: None,
                            position: None,
                            allowed_role_ids: None,
                            require_for_publish: Some(should_require),
                        },
                    )
                    .await;
            }
        }

        self.repo
            .upsert_workflow_config(&WorkflowConfigDto {
                name,
                content_types: input.content_types,
                required_stage_id: req_stage,
                updated_at: None,
            })
            .await
    }

    // =========================================================================
    // 2b. Admin Single Sign-On (Google & GitHub OAuth2)
    // =========================================================================

    pub async fn list_admin_sso_providers(&self) -> ApiResult<Vec<AdminSsoProviderDto>> {
        let saved = self.repo.list_admin_sso_providers().await?;
        let mut by_key = BTreeMap::new();
        for rec in saved {
            by_key.insert(rec.provider.clone(), rec);
        }

        let mut out = Vec::with_capacity(2);
        for key in ["google", "github"] {
            if let Some(rec) = by_key.remove(key) {
                out.push(AdminSsoProviderDto {
                    provider: rec.provider,
                    enabled: rec.enabled,
                    client_id: rec.client_id,
                    has_client_secret: !rec.client_secret.is_empty(),
                    updated_at: Some(rec.updated_at),
                });
            } else {
                out.push(AdminSsoProviderDto {
                    provider: key.to_string(),
                    enabled: false,
                    client_id: String::new(),
                    has_client_secret: false,
                    updated_at: None,
                });
            }
        }
        Ok(out)
    }

    pub async fn list_public_sso_providers(&self) -> ApiResult<Vec<PublicSsoProviderDto>> {
        let list = self.list_admin_sso_providers().await?;
        Ok(list
            .into_iter()
            .filter(|p| p.enabled && !p.client_id.trim().is_empty() && p.has_client_secret)
            .map(|p| PublicSsoProviderDto {
                label: if p.provider == "google" {
                    "Google".to_string()
                } else {
                    "GitHub".to_string()
                },
                provider: p.provider,
            })
            .collect())
    }

    pub async fn update_admin_sso_provider(
        &self,
        raw_provider: &str,
        input: UpdateAdminSsoProviderInput,
    ) -> ApiResult<AdminSsoProviderDto> {
        let provider = raw_provider.trim().to_ascii_lowercase();
        if provider != "google" && provider != "github" {
            return Err(ApiError::NotFound(format!(
                "SSO provider '{provider}' is not supported (only google and github)"
            )));
        }

        let existing = self.repo.get_admin_sso_provider(&provider).await?;
        let client_id = input.client_id.trim().to_string();
        let client_secret = match input.client_secret {
            Some(raw) if raw.trim().is_empty() => existing
                .as_ref()
                .map(|e| e.client_secret.clone())
                .unwrap_or_default(),
            Some(raw) => raw.trim().to_string(),
            None => existing
                .as_ref()
                .map(|e| e.client_secret.clone())
                .unwrap_or_default(),
        };

        if input.enabled {
            if client_id.is_empty() {
                return Err(ApiError::Validation {
                    message: "Client ID is required when enabling SSO.".into(),
                    details: serde_json::json!({ "field": "clientId" }),
                });
            }
            if client_secret.is_empty() {
                return Err(ApiError::Validation {
                    message: "Client Secret is required when enabling SSO.".into(),
                    details: serde_json::json!({ "field": "clientSecret" }),
                });
            }
        }

        let saved = self
            .repo
            .upsert_admin_sso_provider(&provider, input.enabled, &client_id, &client_secret)
            .await?;

        Ok(AdminSsoProviderDto {
            provider: saved.provider,
            enabled: saved.enabled,
            client_id: saved.client_id,
            has_client_secret: !saved.client_secret.is_empty(),
            updated_at: Some(saved.updated_at),
        })
    }

    pub async fn build_admin_sso_authorize_url(
        &self,
        raw_provider: &str,
        redirect_origin: &str,
    ) -> ApiResult<String> {
        let provider = raw_provider.trim().to_ascii_lowercase();
        let cfg = self
            .repo
            .get_admin_sso_provider(&provider)
            .await?
            .filter(|c| c.enabled && !c.client_id.is_empty() && !c.client_secret.is_empty())
            .ok_or_else(|| {
                ApiError::BadRequest(format!("SSO provider '{provider}' is not enabled."))
            })?;

        let state_nonce = random_hex_32();
        self.auth
            .store_sso_cache(
                &format!("rapi:sso:state:{state_nonce}"),
                &format!("{provider}|{redirect_origin}"),
                300,
            )
            .await?;

        let callback_url = format!(
            "{}/api/admin/connect/{provider}/callback",
            redirect_origin.trim_end_matches('/')
        );
        let encoded_cb = percent_encode_component(&callback_url);
        let encoded_client_id = percent_encode_component(&cfg.client_id);

        let url = match provider.as_str() {
            "google" => format!(
                "https://accounts.google.com/o/oauth2/v2/auth?client_id={encoded_client_id}&redirect_uri={encoded_cb}&response_type=code&scope=openid%20email%20profile&state={state_nonce}&access_type=online&prompt=select_account"
            ),
            "github" => format!(
                "https://github.com/login/oauth/authorize?client_id={encoded_client_id}&redirect_uri={encoded_cb}&scope=user:email&state={state_nonce}"
            ),
            _ => {
                return Err(ApiError::NotFound(format!(
                    "Unsupported SSO provider '{provider}'"
                )));
            }
        };

        Ok(url)
    }

    pub async fn complete_admin_sso_callback(
        &self,
        raw_provider: &str,
        code: &str,
        state_nonce: &str,
        fallback_origin: &str,
    ) -> ApiResult<(String, String)> {
        let provider = raw_provider.trim().to_ascii_lowercase();
        let Some(stored) = self
            .auth
            .consume_sso_cache(&format!("rapi:sso:state:{state_nonce}"))
            .await?
        else {
            return Err(ApiError::BadRequest(
                "Invalid or expired SSO state. Please try again.".into(),
            ));
        };

        let (stored_provider, redirect_origin) = stored
            .split_once('|')
            .unwrap_or((provider.as_str(), fallback_origin));
        if stored_provider != provider {
            return Err(ApiError::BadRequest("SSO provider mismatch.".into()));
        }

        let cfg = self
            .repo
            .get_admin_sso_provider(&provider)
            .await?
            .filter(|c| c.enabled && !c.client_id.is_empty() && !c.client_secret.is_empty())
            .ok_or_else(|| ApiError::BadRequest("SSO provider is disabled.".into()))?;

        let callback_url = format!(
            "{}/api/admin/connect/{provider}/callback",
            redirect_origin.trim_end_matches('/')
        );

        let email = match provider.as_str() {
            "google" => {
                let token_res = self
                    .http_client
                    .post("https://oauth2.googleapis.com/token")
                    .form(&[
                        ("code", code),
                        ("client_id", cfg.client_id.as_str()),
                        ("client_secret", cfg.client_secret.as_str()),
                        ("redirect_uri", callback_url.as_str()),
                        ("grant_type", "authorization_code"),
                    ])
                    .send()
                    .await
                    .map_err(|e| ApiError::Internal(format!("Google token request failed: {e}")))?;

                if !token_res.status().is_success() {
                    return Err(ApiError::BadRequest(
                        "Failed to exchange Google authorization code.".into(),
                    ));
                }
                let token_json: serde_json::Value = token_res.json().await.map_err(|e| {
                    ApiError::Internal(format!("Google token parse failed: {e}"))
                })?;
                let access_token = token_json
                    .get("access_token")
                    .and_then(|v| v.as_str())
                    .ok_or_else(|| ApiError::BadRequest("Missing Google access_token".into()))?;

                let user_res = self
                    .http_client
                    .get("https://www.googleapis.com/oauth2/v3/userinfo")
                    .bearer_auth(access_token)
                    .send()
                    .await
                    .map_err(|e| ApiError::Internal(format!("Google userinfo failed: {e}")))?;
                let user_json: serde_json::Value = user_res.json().await.map_err(|e| {
                    ApiError::Internal(format!("Google userinfo parse failed: {e}"))
                })?;
                user_json
                    .get("email")
                    .and_then(|v| v.as_str())
                    .map(str::to_string)
                    .ok_or_else(|| {
                        ApiError::BadRequest("Google account did not return an email address.".into())
                    })?
            }
            "github" => {
                let token_res = self
                    .http_client
                    .post("https://github.com/login/oauth/access_token")
                    .header("Accept", "application/json")
                    .form(&[
                        ("code", code),
                        ("client_id", cfg.client_id.as_str()),
                        ("client_secret", cfg.client_secret.as_str()),
                        ("redirect_uri", callback_url.as_str()),
                    ])
                    .send()
                    .await
                    .map_err(|e| ApiError::Internal(format!("GitHub token request failed: {e}")))?;

                if !token_res.status().is_success() {
                    return Err(ApiError::BadRequest(
                        "Failed to exchange GitHub authorization code.".into(),
                    ));
                }
                let token_json: serde_json::Value = token_res.json().await.map_err(|e| {
                    ApiError::Internal(format!("GitHub token parse failed: {e}"))
                })?;
                let access_token = token_json
                    .get("access_token")
                    .and_then(|v| v.as_str())
                    .ok_or_else(|| ApiError::BadRequest("Missing GitHub access_token".into()))?;

                let emails_res = self
                    .http_client
                    .get("https://api.github.com/user/emails")
                    .header("User-Agent", "RAPI-Admin-SSO/0.1")
                    .header("Accept", "application/vnd.github+json")
                    .bearer_auth(access_token)
                    .send()
                    .await
                    .map_err(|e| ApiError::Internal(format!("GitHub emails request failed: {e}")))?;

                let emails_json: serde_json::Value = emails_res.json().await.map_err(|e| {
                    ApiError::Internal(format!("GitHub emails parse failed: {e}"))
                })?;

                let primary_email = emails_json
                    .as_array()
                    .and_then(|arr| {
                        arr.iter()
                            .find(|e| {
                                e.get("primary").and_then(|v| v.as_bool()) == Some(true)
                                    && e.get("verified").and_then(|v| v.as_bool()) == Some(true)
                            })
                            .or_else(|| {
                                arr.iter()
                                    .find(|e| e.get("verified").and_then(|v| v.as_bool()) == Some(true))
                            })
                            .and_then(|e| e.get("email"))
                            .and_then(|v| v.as_str())
                    })
                    .map(str::to_string);

                primary_email.ok_or_else(|| {
                    ApiError::BadRequest(
                        "GitHub account does not have a verified email address.".into(),
                    )
                })?
            }
            _ => {
                return Err(ApiError::NotFound("Unsupported SSO provider".into()));
            }
        };

        // Verify the administrator exists and is active, then issue a 60s single-use sso_code
        let sso_code = random_hex_32();
        self.auth
            .store_sso_cache(&format!("rapi:sso:code:{sso_code}"), &email, 60)
            .await?;

        Ok((sso_code, redirect_origin.to_string()))
    }

    pub async fn exchange_admin_sso_code(
        &self,
        sso_code: &str,
        user_agent: Option<&str>,
        ip: Option<&str>,
    ) -> ApiResult<AuthTokenResponse> {
        let Some(email) = self
            .auth
            .consume_sso_cache(&format!("rapi:sso:code:{sso_code}"))
            .await?
        else {
            return Err(ApiError::Unauthorized(
                "Invalid or expired SSO login code.".into(),
            ));
        };

        self.auth
            .login_admin_by_sso_email(&email, user_agent, ip)
            .await
    }

    // =========================================================================
    // 2. Webhooks (HMAC-SHA256 Signing, SSRF Guard & Retry Worker)
    // =========================================================================

    pub async fn list_webhooks(&self) -> ApiResult<Vec<WebhookDto>> {
        self.repo.list_webhooks().await
    }

    pub async fn create_webhook(&self, input: CreateWebhookInput) -> ApiResult<WebhookDto> {
        let name = input.name.trim();
        if name.is_empty() || name.len() > 100 {
            return Err(ApiError::Validation {
                message: "Webhook name must be 1..100 characters".into(),
                details: serde_json::json!({ "field": "name" }),
            });
        }
        validate_webhook_url(&input.url, self.config.is_production())?;
        validate_webhook_events(&input.events)?;

        let clean_secret = input
            .secret
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty());

        self.repo
            .create_webhook(
                name,
                input.url.trim(),
                &input.headers,
                &input.events,
                clean_secret,
                input.is_enabled,
            )
            .await
    }

    pub async fn update_webhook(
        &self,
        id: &str,
        input: UpdateWebhookInput,
    ) -> ApiResult<WebhookDto> {
        if let Some(url) = &input.url {
            validate_webhook_url(url, self.config.is_production())?;
        }
        if let Some(events) = &input.events {
            validate_webhook_events(events)?;
        }
        let secret_change = input.secret.as_ref().map(|opt| {
            opt.as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
        });

        self.repo
            .update_webhook(
                id,
                input.name.as_deref(),
                input.url.as_deref(),
                input.headers.as_ref(),
                input.events.as_deref(),
                secret_change,
                input.is_enabled,
            )
            .await
    }

    pub async fn delete_webhook(&self, id: &str) -> ApiResult<()> {
        self.repo.delete_webhook(id).await
    }

    pub async fn list_webhook_deliveries(&self, id: &str) -> ApiResult<Vec<WebhookDeliveryDto>> {
        self.repo.list_webhook_deliveries(id).await
    }

    /// Enqueues async delivery jobs for all enabled webhooks subscribed to `event`.
    pub async fn emit_webhook_event(
        &self,
        event: &str,
        model: Option<&str>,
        entry: serde_json::Value,
    ) {
        let Ok(matching) = self.repo.list_enabled_webhooks_for_event(event).await else {
            return;
        };
        if matching.is_empty() {
            return;
        }
        let created_at = Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
        for wh in matching {
            let payload = serde_json::json!({
                "webhookId": wh.dto.id,
                "event": event,
                "body": {
                    "event": event,
                    "createdAt": created_at,
                    "model": model,
                    "entry": entry,
                }
            });
            let _ = self
                .queue
                .enqueue(JobMessage::new("rapi:jobs:webhook", payload))
                .await;
        }
    }

    /// Synchronously executes a test delivery against `webhook_id` so the admin sees immediate feedback.
    pub async fn trigger_test_webhook(&self, webhook_id: &str) -> ApiResult<WebhookDeliveryDto> {
        let body = serde_json::json!({
            "event": "trigger-test",
            "createdAt": Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true),
            "model": null,
            "entry": { "ping": "rapi-webhook-test" }
        });
        let (delivery, _) = self
            .execute_webhook_delivery(webhook_id, "trigger-test", &body, 1)
            .await?;
        Ok(delivery)
    }

    /// Background worker entrypoint executing a queued webhook delivery (returning `Err` on failure to trigger backoff retry).
    pub async fn process_webhook_job(&self, job: &JobMessage) -> ApiResult<()> {
        let Some(wh_id) = job.payload.get("webhookId").and_then(|v| v.as_str()) else {
            return Ok(());
        };
        let event = job
            .payload
            .get("event")
            .and_then(|v| v.as_str())
            .unwrap_or("entry.update");
        let body = job
            .payload
            .get("body")
            .cloned()
            .unwrap_or_else(|| serde_json::json!({}));

        let attempt = (job.attempts as i64).max(1);
        let (delivery, err_opt) = self
            .execute_webhook_delivery(wh_id, event, &body, attempt)
            .await?;

        if !delivery.success {
            return Err(ApiError::Internal(
                err_opt.unwrap_or_else(|| format!("Webhook returned HTTP {:?}", delivery.status_code)),
            ));
        }
        Ok(())
    }

    async fn execute_webhook_delivery(
        &self,
        webhook_id: &str,
        event: &str,
        body_val: &serde_json::Value,
        attempt: i64,
    ) -> ApiResult<(WebhookDeliveryDto, Option<String>)> {
        let wh = self
            .repo
            .get_webhook_record(webhook_id)
            .await?
            .ok_or_else(|| ApiError::NotFound(format!("Webhook '{webhook_id}' not found")))?;

        validate_webhook_url(&wh.dto.url, self.config.is_production())?;
        if self.config.is_production() {
            verify_webhook_dns_not_private(&wh.dto.url).await?;
        }

        let raw_body = serde_json::to_string(body_val).unwrap_or_else(|_| "{}".to_string());
        let mut req = self
            .http_client
            .post(&wh.dto.url)
            .header("Content-Type", "application/json")
            .header("X-Strapi-Event", event)
            .header("X-Rapi-Event", event);

        for (hk, hv) in &wh.dto.headers {
            let clean_k = hk.trim();
            if !clean_k.is_empty() && !is_reserved_webhook_header(clean_k) {
                req = req.header(clean_k, hv.trim());
            }
        }

        if let Some(secret) = wh.secret.as_deref() {
            let sig = compute_hmac_sha256_hex(secret, raw_body.as_bytes())?;
            req = req.header("X-Rapi-Signature", format!("sha256={sig}"));
        }

        let started = Instant::now();
        let send_res = req.body(raw_body.clone()).send().await;
        let duration_ms = started.elapsed().as_millis() as i64;

        let (status_code, success, resp_snippet, err_reason) = match send_res {
            Ok(resp) => {
                let code = resp.status().as_u16() as i64;
                let ok = resp.status().is_success();
                let txt = resp.text().await.unwrap_or_default();
                let truncated: String = txt.chars().take(1024).collect();
                (
                    Some(code),
                    ok,
                    Some(truncated),
                    if ok {
                        None
                    } else {
                        Some(format!("HTTP {code}"))
                    },
                )
            }
            Err(e) => {
                let msg = e.to_string();
                (None, false, Some(msg.clone()), Some(msg))
            }
        };

        let delivery = self
            .repo
            .record_webhook_delivery(RecordWebhookDeliveryInput {
                webhook_id: webhook_id.to_string(),
                event: event.to_string(),
                status_code,
                success,
                attempts: attempt,
                request_json: raw_body,
                response_body: resp_snippet,
                duration_ms: Some(duration_ms),
            })
            .await?;

        Ok((delivery, err_reason))
    }

    // =========================================================================
    // 3. Email Service (`lettre` SMTP + Templates + Outbox + DB Settings)
    // =========================================================================

    async fn effective_email_settings(&self) -> ApiResult<(EmailSettingsRecord, bool)> {
        if let Some(saved) = self.repo.get_email_settings().await? {
            return Ok((saved, true));
        }

        let raw_from = self.config.smtp_from.trim();
        let (default_sender_name, default_sender_email) =
            if let Some((left, right)) = raw_from.split_once('<') {
                let name = left.trim().trim_matches('"').trim_matches('\'');
                let email = right.trim_end_matches('>').trim();
                (
                    if name.is_empty() {
                        "Strapi".to_string()
                    } else {
                        name.to_string()
                    },
                    if email.is_empty() {
                        "no-reply@strapi.io".to_string()
                    } else {
                        email.to_string()
                    },
                )
            } else if !raw_from.is_empty() && raw_from != "noreply@rapi.local" {
                ("Strapi".to_string(), raw_from.to_string())
            } else {
                ("Strapi".to_string(), "no-reply@strapi.io".to_string())
            };

        let provider = if self.config.smtp_host.is_some() {
            "nodemailer".to_string()
        } else {
            "sendmail".to_string()
        };

        Ok((
            EmailSettingsRecord {
                default_sender_name,
                default_sender_email,
                default_reply_to: String::new(),
                provider,
                smtp_host: self.config.smtp_host.clone(),
                smtp_port: self.config.smtp_port,
                smtp_username: self.config.smtp_username.clone(),
                smtp_password: self.config.smtp_password.clone(),
                updated_at: String::new(),
            },
            false,
        ))
    }

    fn format_email_settings_dto(rec: EmailSettingsRecord, persisted: bool) -> EmailSettingsStatusDto {
        let smtp_configured =
            matches!(rec.provider.as_str(), "nodemailer" | "smtp") && rec.smtp_host.is_some();
        let from_address = if rec.default_sender_name.trim().is_empty() {
            rec.default_sender_email.clone()
        } else {
            format!(
                "{} <{}>",
                rec.default_sender_name.trim(),
                rec.default_sender_email.trim()
            )
        };
        EmailSettingsStatusDto {
            default_sender_name: rec.default_sender_name,
            default_sender_email: rec.default_sender_email,
            default_reply_to: rec.default_reply_to,
            provider: rec.provider,
            smtp_configured,
            smtp_host: rec.smtp_host,
            smtp_port: rec.smtp_port,
            smtp_username: rec.smtp_username,
            has_smtp_password: rec.smtp_password.as_ref().is_some_and(|s| !s.is_empty()),
            from_address,
            updated_at: if persisted && !rec.updated_at.is_empty() {
                Some(rec.updated_at)
            } else {
                None
            },
        }
    }

    pub async fn get_email_settings_status(&self) -> ApiResult<EmailSettingsStatusDto> {
        let (rec, persisted) = self.effective_email_settings().await?;
        Ok(Self::format_email_settings_dto(rec, persisted))
    }

    pub async fn update_email_settings(
        &self,
        input: UpdateEmailSettingsInput,
    ) -> ApiResult<EmailSettingsStatusDto> {
        let sender_name = input.default_sender_name.trim().to_string();
        if sender_name.len() > 120 {
            return Err(ApiError::Validation {
                message: "Default sender name must be at most 120 characters".into(),
                details: serde_json::json!({ "field": "defaultSenderName" }),
            });
        }

        let sender_email = input.default_sender_email.trim().to_string();
        validate_email(&sender_email)?;
        sender_email
            .parse::<lettre::Address>()
            .map_err(|e| ApiError::Validation {
                message: format!("Invalid default sender email '{sender_email}': {e}"),
                details: serde_json::json!({ "field": "defaultSenderEmail" }),
            })?;

        let reply_to = input.default_reply_to.trim().to_string();
        if !reply_to.is_empty() {
            reply_to
                .parse::<Mailbox>()
                .map_err(|e| ApiError::Validation {
                    message: format!("Invalid default response email '{reply_to}': {e}"),
                    details: serde_json::json!({ "field": "defaultReplyTo" }),
                })?;
        }

        let normalized_provider = match input.provider.trim().to_ascii_lowercase().as_str() {
            "sendmail" | "local" | "local-outbox" => "sendmail".to_string(),
            "nodemailer" | "smtp" | "lettre-smtp" => "nodemailer".to_string(),
            other => {
                return Err(ApiError::Validation {
                    message: format!(
                        "Unsupported email provider '{other}'. Choose 'sendmail' or 'nodemailer'"
                    ),
                    details: serde_json::json!({ "field": "provider" }),
                });
            }
        };

        let (existing, _) = self.effective_email_settings().await?;

        let smtp_host = input
            .smtp_host
            .map(|h| h.trim().to_string())
            .filter(|h| !h.is_empty());
        let smtp_port = input.smtp_port.unwrap_or(existing.smtp_port);
        if smtp_port == 0 {
            return Err(ApiError::Validation {
                message: "SMTP port must be between 1 and 65535".into(),
                details: serde_json::json!({ "field": "smtpPort" }),
            });
        }

        if normalized_provider == "nodemailer" && smtp_host.is_none() {
            return Err(ApiError::Validation {
                message: "SMTP host is required when using the nodemailer (SMTP) provider".into(),
                details: serde_json::json!({ "field": "smtpHost" }),
            });
        }

        let smtp_username = input
            .smtp_username
            .map(|u| u.trim().to_string())
            .filter(|u| !u.is_empty());

        let smtp_password = match input.smtp_password {
            Some(raw) if raw.is_empty() => None,
            Some(raw) => Some(raw),
            None => existing.smtp_password,
        };

        let saved = self
            .repo
            .upsert_email_settings(UpsertEmailSettingsRecord {
                default_sender_name: sender_name,
                default_sender_email: sender_email,
                default_reply_to: reply_to,
                provider: normalized_provider,
                smtp_host,
                smtp_port,
                smtp_username,
                smtp_password,
            })
            .await?;

        Ok(Self::format_email_settings_dto(saved, true))
    }

    pub async fn list_email_templates(&self) -> ApiResult<Vec<EmailTemplateDto>> {
        self.repo.list_email_templates().await
    }

    pub async fn create_email_template(
        &self,
        input: CreateEmailTemplateInput,
    ) -> ApiResult<EmailTemplateDto> {
        let name = input.name.trim().to_string();
        if name.is_empty() || name.len() > 120 {
            return Err(ApiError::Validation {
                message: "Template name is required (1..120 characters)".into(),
                details: serde_json::json!({ "field": "name" }),
            });
        }

        let raw_code = input
            .code
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(slugify_template_code)
            .unwrap_or_else(|| slugify_template_code(&name));

        if raw_code.len() < 2 || raw_code.len() > 64 {
            return Err(ApiError::Validation {
                message: "Template code must be between 2 and 64 characters".into(),
                details: serde_json::json!({ "field": "code" }),
            });
        }

        let shipper_name = if input.shipper_name.trim().is_empty() {
            "Administration Panel".to_string()
        } else {
            input.shipper_name.trim().to_string()
        };

        let shipper_email = if input.shipper_email.trim().is_empty() {
            "no-reply@strapi.io".to_string()
        } else {
            let trimmed = input.shipper_email.trim().to_string();
            validate_email(&trimmed)?;
            trimmed
                .parse::<lettre::Address>()
                .map_err(|e| ApiError::Validation {
                    message: format!("Invalid shipper email '{trimmed}': {e}"),
                    details: serde_json::json!({ "field": "shipperEmail" }),
                })?;
            trimmed
        };

        let response_email = input.response_email.trim().to_string();
        if !response_email.is_empty() {
            response_email
                .parse::<Mailbox>()
                .map_err(|e| ApiError::Validation {
                    message: format!("Invalid response email '{response_email}': {e}"),
                    details: serde_json::json!({ "field": "responseEmail" }),
                })?;
        }

        let subject = input.subject.trim().to_string();
        if subject.is_empty() || subject.len() > 255 {
            return Err(ApiError::Validation {
                message: "Subject is required (1..255 characters)".into(),
                details: serde_json::json!({ "field": "subject" }),
            });
        }

        if input.html_body.trim().is_empty() {
            return Err(ApiError::Validation {
                message: "Message is required".into(),
                details: serde_json::json!({ "field": "htmlBody" }),
            });
        }

        let text_body = input
            .text_body
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from)
            .unwrap_or_else(|| strip_html_tags(&input.html_body));

        let icon = input
            .icon
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or("mail")
            .to_string();

        self.repo
            .create_email_template(CreateEmailTemplateRecord {
                code: raw_code,
                name,
                shipper_name,
                shipper_email,
                response_email,
                subject,
                html_body: input.html_body,
                text_body,
                icon,
            })
            .await
    }

    pub async fn upsert_email_template(
        &self,
        code: &str,
        input: UpsertEmailTemplateInput,
    ) -> ApiResult<EmailTemplateDto> {
        let clean_code = code.trim();
        if clean_code.is_empty() || input.subject.trim().is_empty() {
            return Err(ApiError::Validation {
                message: "Template code and subject are required".into(),
                details: serde_json::json!({ "field": "subject" }),
            });
        }
        if input.html_body.trim().is_empty() {
            return Err(ApiError::Validation {
                message: "Message is required".into(),
                details: serde_json::json!({ "field": "htmlBody" }),
            });
        }

        if let Some(se) = input.shipper_email.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            validate_email(se)?;
            se.parse::<lettre::Address>()
                .map_err(|e| ApiError::Validation {
                    message: format!("Invalid shipper email '{se}': {e}"),
                    details: serde_json::json!({ "field": "shipperEmail" }),
                })?;
        }

        if let Some(re) = input.response_email.as_deref().map(str::trim).filter(|s| !s.is_empty())
        {
            re.parse::<Mailbox>().map_err(|e| ApiError::Validation {
                message: format!("Invalid response email '{re}': {e}"),
                details: serde_json::json!({ "field": "responseEmail" }),
            })?;
        }

        let text_body = if input.text_body.trim().is_empty() {
            strip_html_tags(&input.html_body)
        } else {
            input.text_body
        };

        self.repo
            .upsert_email_template(
                clean_code,
                UpdateEmailTemplateRecord {
                    name: input.name,
                    shipper_name: input.shipper_name,
                    shipper_email: input.shipper_email,
                    response_email: input.response_email,
                    subject: input.subject.trim().to_string(),
                    html_body: input.html_body,
                    text_body,
                    icon: input.icon,
                },
            )
            .await
    }

    pub async fn delete_email_template(&self, code: &str) -> ApiResult<()> {
        self.repo.delete_email_template(code).await
    }

    pub async fn list_email_outbox(&self) -> ApiResult<Vec<EmailOutboxDto>> {
        self.repo.list_email_outbox().await
    }

    pub async fn send_test_email(&self, input: SendTestEmailInput) -> ApiResult<EmailOutboxDto> {
        validate_email(&input.to)?;
        let subject = input
            .subject
            .as_deref()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or("RAPI Test Email");
        self.deliver_email_with_overrides(
            input.to.trim(),
            subject,
            "<h2>RAPI Email Test</h2><p>Your email delivery pipeline is working properly.</p>",
            "RAPI Email Test: Your email delivery pipeline is working properly.",
            None,
            None,
            None,
        )
        .await
    }

    pub async fn send_templated_email(
        &self,
        code: &str,
        to: &str,
        vars: &BTreeMap<String, String>,
    ) -> ApiResult<EmailOutboxDto> {
        let tpl = self
            .repo
            .get_email_template_by_code(code)
            .await?
            .unwrap_or(EmailTemplateDto {
                id: format!("tpl_{code}"),
                code: code.to_string(),
                name: code.to_string(),
                shipper_name: String::new(),
                shipper_email: String::new(),
                response_email: String::new(),
                subject: format!("Notification ({code})"),
                html_body: "<p>{{ code }}</p>".to_string(),
                text_body: "{{ code }}".to_string(),
                icon: "mail".to_string(),
                is_system: false,
                created_at: String::new(),
                updated_at: String::new(),
            });

        let subject = render_template_vars(&tpl.subject, vars);
        let html = render_template_vars(&tpl.html_body, vars);
        let text = render_template_vars(&tpl.text_body, vars);

        let shipper_name_override = Some(tpl.shipper_name.as_str()).filter(|s| !s.trim().is_empty());
        let shipper_email_override =
            Some(tpl.shipper_email.as_str()).filter(|s| !s.trim().is_empty());
        let response_email_override =
            Some(tpl.response_email.as_str()).filter(|s| !s.trim().is_empty());

        self.deliver_email_with_overrides(
            to,
            &subject,
            &html,
            &text,
            shipper_name_override,
            shipper_email_override,
            response_email_override,
        )
        .await
    }

    pub async fn process_email_job(&self, job: &JobMessage) -> ApiResult<()> {
        let Some(to) = job.payload.get("to").and_then(|v| v.as_str()) else {
            return Ok(());
        };
        let tpl_code = job
            .payload
            .get("templateCode")
            .and_then(|v| v.as_str())
            .unwrap_or("welcome");

        if self.repo.get_email_template_by_code(tpl_code).await?.is_none() {
            return Ok(());
        }

        let mut vars = BTreeMap::new();
        if let Some(obj) = job.payload.get("vars").and_then(|v| v.as_object()) {
            for (k, v) in obj {
                if let Some(s) = v.as_str() {
                    vars.insert(k.clone(), s.to_string());
                }
            }
        }
        let _ = self.send_templated_email(tpl_code, to, &vars).await?;
        Ok(())
    }

    #[allow(clippy::too_many_arguments)]
    async fn deliver_email_with_overrides(
        &self,
        to: &str,
        subject: &str,
        html_body: &str,
        text_body: &str,
        shipper_name_override: Option<&str>,
        shipper_email_override: Option<&str>,
        response_email_override: Option<&str>,
    ) -> ApiResult<EmailOutboxDto> {
        let (settings, _) = self.effective_email_settings().await?;
        let effective_sender_email = shipper_email_override
            .unwrap_or(settings.default_sender_email.as_str())
            .trim();
        let effective_sender_name = shipper_name_override
            .unwrap_or(settings.default_sender_name.as_str())
            .trim();
        let effective_reply_to = response_email_override
            .unwrap_or(settings.default_reply_to.as_str())
            .trim();

        let sender_addr: lettre::Address = effective_sender_email
            .parse()
            .map_err(|e| ApiError::Validation {
                message: format!("Invalid sender email address: {e}"),
                details: serde_json::json!({}),
            })?;
        let sender_name_opt = if effective_sender_name.is_empty() {
            None
        } else {
            Some(effective_sender_name.to_string())
        };
        let from_display = match &sender_name_opt {
            Some(name) => format!("{name} <{effective_sender_email}>"),
            None => effective_sender_email.to_string(),
        };
        let from_mbox = Mailbox::new(sender_name_opt, sender_addr);

        let to_mbox: Mailbox = to.parse().map_err(|e| ApiError::Validation {
            message: format!("Invalid recipient email address '{to}': {e}"),
            details: serde_json::json!({ "field": "to" }),
        })?;

        let mut msg_builder = Message::builder()
            .from(from_mbox)
            .to(to_mbox)
            .subject(subject);

        if !effective_reply_to.is_empty() {
            let reply_mbox: Mailbox = effective_reply_to
                .parse()
                .map_err(|e| ApiError::Validation {
                    message: format!("Invalid response email: {e}"),
                    details: serde_json::json!({ "field": "responseEmail" }),
                })?;
            msg_builder = msg_builder.reply_to(reply_mbox);
        }

        let email_msg = msg_builder
            .multipart(
                MultiPart::alternative()
                    .singlepart(
                        SinglePart::builder()
                            .header(ContentType::TEXT_PLAIN)
                            .body(text_body.to_string()),
                    )
                    .singlepart(
                        SinglePart::builder()
                            .header(ContentType::TEXT_HTML)
                            .body(html_body.to_string()),
                    ),
            )
            .map_err(|e| ApiError::Internal(format!("Build email message failed: {e}")))?;

        let use_smtp = matches!(settings.provider.as_str(), "nodemailer" | "smtp")
            && settings.smtp_host.is_some();

        if use_smtp {
            let smtp_host = settings.smtp_host.as_deref().unwrap_or_default();
            let mut builder = AsyncSmtpTransport::<Tokio1Executor>::relay(smtp_host)
                .map_err(|e| ApiError::Internal(format!("SMTP relay init failed: {e}")))?
                .port(settings.smtp_port);

            if let (Some(u), Some(p)) = (&settings.smtp_username, &settings.smtp_password) {
                builder = builder.credentials(Credentials::new(u.clone(), p.clone()));
            }
            let mailer = builder.build();
            match mailer.send(email_msg).await {
                Ok(_) => {
                    self.repo
                        .record_email_outbox(RecordEmailOutboxInput {
                            to_address: to.to_string(),
                            from_address: from_display,
                            subject: subject.to_string(),
                            html_body: html_body.to_string(),
                            text_body: text_body.to_string(),
                            transport: "smtp".to_string(),
                            status: "sent".to_string(),
                            error_message: None,
                        })
                        .await
                }
                Err(err) => {
                    let msg = err.to_string();
                    let _ = self
                        .repo
                        .record_email_outbox(RecordEmailOutboxInput {
                            to_address: to.to_string(),
                            from_address: from_display,
                            subject: subject.to_string(),
                            html_body: html_body.to_string(),
                            text_body: text_body.to_string(),
                            transport: "smtp".to_string(),
                            status: "failed".to_string(),
                            error_message: Some(msg.clone()),
                        })
                        .await;
                    Err(ApiError::Internal(format!("SMTP send failed: {msg}")))
                }
            }
        } else {
            // Zero-config sendmail / local outbox mode: persist constructed MIME message to SQLite `email_outbox`
            self.repo
                .record_email_outbox(RecordEmailOutboxInput {
                    to_address: to.to_string(),
                    from_address: from_display,
                    subject: subject.to_string(),
                    html_body: html_body.to_string(),
                    text_body: text_body.to_string(),
                    transport: "local".to_string(),
                    status: "sent".to_string(),
                    error_message: None,
                })
                .await
        }
    }

    // =========================================================================
    // 4. Data Management / Transfer (JSON Bundle, CSV, Strapi v5 Importer)
    // =========================================================================

    pub async fn export_json_bundle(&self) -> ApiResult<PlatformBundleDto> {
        let locales = self.governance.list_locales().await?;
        let schemas = self.schema.list_schemas().await?;
        let mut documents = Vec::new();

        for schema in schemas.iter().filter(|s| s.kind != ContentKind::Component) {
            let target_locales: Vec<String> = if schema.i18n_enabled {
                locales.iter().map(|l| l.code.clone()).collect()
            } else {
                vec![self.governance.default_locale().await?]
            };

            let statuses = if schema.draft_and_publish {
                vec![DocumentStatus::Draft, DocumentStatus::Published]
            } else {
                vec![DocumentStatus::Published]
            };

            for loc in &target_locales {
                for st in &statuses {
                    let query = DocumentQuery {
                        locale: Some(loc.clone()),
                        status: Some(*st),
                        page: 1,
                        page_size: 10_000,
                        populate: PopulateSpec::None,
                        ..Default::default()
                    };
                    if let Ok((rows, _)) = self.content.find_many_admin_raw(schema, &query).await {
                        for r in rows {
                            if let Some(mut obj) = r.as_object().cloned() {
                                let doc_id = obj
                                    .remove("documentId")
                                    .and_then(|v| v.as_str().map(String::from))
                                    .unwrap_or_default();
                                obj.remove("id");
                                obj.remove("locale");
                                obj.remove("publishedAt");
                                obj.remove("createdAt");
                                obj.remove("updatedAt");
                                if !doc_id.is_empty() {
                                    documents.push(ExportedDocumentItem {
                                        content_type_uid: schema.uid.clone(),
                                        document_id: doc_id,
                                        locale: loc.clone(),
                                        status: st.as_str().to_string(),
                                        data: obj,
                                    });
                                }
                            }
                        }
                    }
                }
            }
        }

        Ok(PlatformBundleDto {
            version: "rapi-bundle-v1".to_string(),
            exported_at: Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true),
            locales,
            schemas,
            documents,
        })
    }

    pub async fn import_json_bundle(
        &self,
        bundle: PlatformBundleDto,
        actor_id: Option<&str>,
    ) -> ApiResult<DataTransferSummaryDto> {
        let mut locales_imported = 0;
        let existing_locales = self.governance.list_locales().await?;
        for loc in bundle.locales {
            if !existing_locales.iter().any(|l| l.code == loc.code) {
                let _ = self
                    .governance
                    .create_locale(CreateLocaleInput {
                        code: loc.code,
                        name: loc.name,
                        is_default: false,
                    })
                    .await;
                locales_imported += 1;
            }
        }

        // Import components before collection/single types so component references validate cleanly
        let mut ordered_schemas = bundle.schemas;
        ordered_schemas.sort_by_key(|s| if s.kind == ContentKind::Component { 0 } else { 1 });

        let mut schemas_imported = 0;
        for s in ordered_schemas {
            let uid = s.uid.clone();
            if self.schema.get_schema(&uid).await.is_ok() {
                self.schema.update_schema(&uid, s).await?;
            } else {
                self.schema.create_schema(s).await?;
            }
            schemas_imported += 1;
        }

        // Import drafts before published variants so documentId stays consistent
        let mut ordered_docs = bundle.documents;
        ordered_docs.sort_by_key(|d| if d.status == "draft" { 0 } else { 1 });

        let mut documents_imported = 0;
        let mut id_remap: BTreeMap<String, String> = BTreeMap::new();

        for item in ordered_docs {
            let schema = self.schema.get_schema(&item.content_type_uid).await?;
            let status = if item.status == "published" {
                DocumentStatus::Published
            } else {
                DocumentStatus::Draft
            };
            let mapped_id = id_remap
                .get(&item.document_id)
                .cloned()
                .unwrap_or_else(|| item.document_id.clone());

            let exists = self
                .content
                .find_one(
                    &schema,
                    &mapped_id,
                    &item.locale,
                    if schema.draft_and_publish {
                        DocumentStatus::Draft
                    } else {
                        DocumentStatus::Published
                    },
                    &PopulateSpec::None,
                    &[],
                    false,
                )
                .await
                .is_ok();

            if exists {
                self.content
                    .update_entry(
                        &schema,
                        &mapped_id,
                        &item.locale,
                        status,
                        &item.data,
                        actor_id,
                        false,
                    )
                    .await?;
            } else if schema.kind == ContentKind::SingleType {
                let created = self
                    .content
                    .upsert_single(
                        &schema,
                        &item.locale,
                        status,
                        &item.data,
                        actor_id,
                        false,
                    )
                    .await?;
                if let Some(new_id) = created.get("documentId").and_then(|v| v.as_str()) {
                    id_remap.insert(item.document_id, new_id.to_string());
                }
            } else {
                let created = self
                    .content
                    .create_entry(&schema, &item.locale, status, &item.data, actor_id, false)
                    .await?;
                if let Some(new_id) = created.get("documentId").and_then(|v| v.as_str()) {
                    id_remap.insert(item.document_id, new_id.to_string());
                }
            }
            documents_imported += 1;
        }

        Ok(DataTransferSummaryDto {
            schemas_imported,
            locales_imported,
            documents_imported,
            relations_imported: 0,
        })
    }

    pub async fn export_csv(&self, uid: &str, locale: Option<&str>) -> ApiResult<String> {
        let schema = self.schema.get_schema(uid).await?;
        if schema.kind == ContentKind::Component {
            return Err(ApiError::BadRequest(
                "Components cannot be exported as standalone CSV tables".into(),
            ));
        }
        let loc = match locale.filter(|s| !s.is_empty()) {
            Some(l) => l.to_string(),
            None => self.governance.default_locale().await?,
        };

        let phys_fields: Vec<&FieldDefinition> = schema
            .fields
            .iter()
            .filter(|f| f.field_type.has_physical_column() && f.field_type != FieldType::Password)
            .collect();

        let query = DocumentQuery {
            locale: Some(loc),
            page: 1,
            page_size: 10_000,
            ..Default::default()
        };
        let (rows, _) = self.content.find_admin_entries(uid, &query).await?;

        let mut wtr = csv::Writer::from_writer(Vec::new());
        let mut headers = vec!["documentId".to_string(), "locale".to_string()];
        for f in &phys_fields {
            headers.push(f.name.clone());
        }
        wtr.write_record(&headers)
            .map_err(|e| ApiError::Internal(format!("CSV header write failed: {e}")))?;

        for row in rows {
            let Some(obj) = row.as_object() else {
                continue;
            };
            let mut record = Vec::with_capacity(headers.len());
            record.push(
                obj.get("documentId")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .to_string(),
            );
            record.push(
                obj.get("locale")
                    .and_then(|v| v.as_str())
                    .unwrap_or("en")
                    .to_string(),
            );

            for f in &phys_fields {
                let cell = match obj.get(&f.name) {
                    None | Some(serde_json::Value::Null) => String::new(),
                    Some(serde_json::Value::String(s)) => sanitize_csv_cell(s),
                    Some(other) => sanitize_csv_cell(&other.to_string()),
                };
                record.push(cell);
            }
            wtr.write_record(&record)
                .map_err(|e| ApiError::Internal(format!("CSV row write failed: {e}")))?;
        }

        let bytes = wtr
            .into_inner()
            .map_err(|e| ApiError::Internal(format!("CSV flush failed: {e}")))?;
        String::from_utf8(bytes)
            .map_err(|e| ApiError::Internal(format!("CSV UTF-8 encode failed: {e}")))
    }

    pub async fn import_csv(
        &self,
        uid: &str,
        locale: Option<&str>,
        csv_text: &str,
        actor_id: Option<&str>,
    ) -> ApiResult<DataTransferSummaryDto> {
        let schema = self.schema.get_schema(uid).await?;
        let default_loc = match locale.filter(|s| !s.is_empty()) {
            Some(l) => l.to_string(),
            None => self.governance.default_locale().await?,
        };

        let mut rdr = csv::ReaderBuilder::new()
            .trim(csv::Trim::All)
            .from_reader(csv_text.as_bytes());

        let headers = rdr
            .headers()
            .map_err(|e| ApiError::BadRequest(format!("Invalid CSV headers: {e}")))?
            .clone();

        let mut imported = 0;
        let target_status = if schema.draft_and_publish {
            DocumentStatus::Draft
        } else {
            DocumentStatus::Published
        };

        for result in rdr.records() {
            let record =
                result.map_err(|e| ApiError::BadRequest(format!("Invalid CSV row: {e}")))?;
            let mut data_map = serde_json::Map::new();
            let mut row_locale = default_loc.clone();

            for (idx, col_name) in headers.iter().enumerate() {
                let raw_cell = record.get(idx).unwrap_or("").trim();
                if col_name == "locale" && !raw_cell.is_empty() {
                    row_locale = raw_cell.to_string();
                    continue;
                }
                if col_name == "documentId" || raw_cell.is_empty() {
                    continue;
                }
                if let Some(field_def) = schema.fields.iter().find(|f| f.name == col_name) {
                    let val = parse_csv_cell_for_field(field_def, raw_cell);
                    data_map.insert(field_def.name.clone(), val);
                }
            }

            if !data_map.is_empty() {
                let validated_locale = self
                    .governance
                    .resolve_and_validate_locale(schema.i18n_enabled, Some(&row_locale), true)
                    .await?;
                self.content
                    .create_entry(
                        &schema,
                        &validated_locale,
                        target_status,
                        &data_map,
                        actor_id,
                        false,
                    )
                    .await?;
                imported += 1;
            }
        }

        Ok(DataTransferSummaryDto {
            schemas_imported: 0,
            locales_imported: 0,
            documents_imported: imported,
            relations_imported: 0,
        })
    }

    /// Imports a Strapi v5 JSON export archive (`{ schemas: [...], entities: [...] }`).
    pub async fn import_strapi_v5_archive(
        &self,
        archive: &serde_json::Value,
        actor_id: Option<&str>,
    ) -> ApiResult<DataTransferSummaryDto> {
        let mut schemas_imported = 0;
        if let Some(raw_schemas) = archive.get("schemas").and_then(|v| v.as_array()) {
            for rs in raw_schemas {
                if let Some(converted) = convert_strapi_v5_schema(rs) {
                    let uid = converted.uid.clone();
                    if self.schema.get_schema(&uid).await.is_ok() {
                        self.schema.update_schema(&uid, converted).await?;
                    } else {
                        self.schema.create_schema(converted).await?;
                    }
                    schemas_imported += 1;
                }
            }
        }

        let mut documents_imported = 0;
        let def_locale = self.governance.default_locale().await?;

        if let Some(entities) = archive.get("entities").and_then(|v| v.as_array()) {
            for ent in entities {
                let Some(uid) = ent
                    .get("type")
                    .or_else(|| ent.get("uid"))
                    .and_then(|v| v.as_str())
                else {
                    continue;
                };
                let Ok(schema) = self.schema.get_schema(uid).await else {
                    continue;
                };
                let Some(data_obj) = ent.get("data").and_then(|v| v.as_object()) else {
                    continue;
                };

                let locale = data_obj
                    .get("locale")
                    .and_then(|v| v.as_str())
                    .unwrap_or(&def_locale);
                let is_pub = data_obj
                    .get("publishedAt")
                    .is_some_and(|v| !v.is_null());
                let status = if is_pub || !schema.draft_and_publish {
                    DocumentStatus::Published
                } else {
                    DocumentStatus::Draft
                };

                let mut clean_data = serde_json::Map::new();
                for f in schema.fields.iter().filter(|f| f.field_type.has_physical_column()) {
                    if let Some(val) = data_obj.get(&f.name) {
                        clean_data.insert(f.name.clone(), val.clone());
                    }
                }

                self.content
                    .create_entry(&schema, locale, status, &clean_data, actor_id, false)
                    .await?;
                documents_imported += 1;
            }
        }

        Ok(DataTransferSummaryDto {
            schemas_imported,
            locales_imported: 0,
            documents_imported,
            relations_imported: 0,
        })
    }
}

// ============================================================================
// Internal Helpers
// ============================================================================

fn is_reserved_webhook_header(name: &str) -> bool {
    matches!(
        name.to_ascii_lowercase().as_str(),
        "host"
            | "content-length"
            | "transfer-encoding"
            | "x-rapi-signature"
            | "x-rapi-event"
            | "x-strapi-event"
    )
}

async fn verify_webhook_dns_not_private(raw_url: &str) -> ApiResult<()> {
    let rest = raw_url
        .trim()
        .strip_prefix("https://")
        .or_else(|| raw_url.trim().strip_prefix("http://"))
        .unwrap_or("");
    let default_port: u16 = if raw_url.trim().starts_with("https://") {
        443
    } else {
        80
    };
    let authority = rest.split('/').next().unwrap_or("");
    let host_port = authority.rsplit('@').next().unwrap_or(authority);
    let lookup_target = if host_port.contains(':') {
        host_port.to_string()
    } else {
        format!("{host_port}:{default_port}")
    };

    let addrs = tokio::net::lookup_host(&lookup_target).await.map_err(|e| {
        ApiError::BadRequest(format!("Webhook DNS resolution failed for '{host_port}': {e}"))
    })?;
    for sock in addrs {
        let blocked = match sock.ip() {
            std::net::IpAddr::V4(v4) => {
                v4.is_loopback()
                    || v4.is_private()
                    || v4.is_link_local()
                    || v4.is_unspecified()
                    || v4.octets()[0] == 0
            }
            std::net::IpAddr::V6(v6) => v6.is_loopback() || v6.is_unspecified(),
        };
        if blocked {
            return Err(ApiError::BadRequest(
                "Webhook host resolves to a private, loopback, or link-local IP address".into(),
            ));
        }
    }
    Ok(())
}

fn validate_username(username: &str) -> ApiResult<()> {
    let t = username.trim();
    if t.len() < 3
        || t.len() > 48
        || !t
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-' || c == '.')
    {
        return Err(ApiError::Validation {
            message: "Username must be 3..48 ASCII alphanumeric, '_', '-', or '.' characters"
                .into(),
            details: serde_json::json!({ "field": "username" }),
        });
    }
    Ok(())
}

fn validate_webhook_events(events: &[String]) -> ApiResult<()> {
    if events.is_empty() {
        return Err(ApiError::Validation {
            message: "Select at least one webhook event".into(),
            details: serde_json::json!({ "field": "events" }),
        });
    }
    for ev in events {
        if ev != "*" && !SUPPORTED_WEBHOOK_EVENTS.contains(&ev.as_str()) {
            return Err(ApiError::Validation {
                message: format!("Unsupported webhook event '{ev}'"),
                details: serde_json::json!({ "event": ev }),
            });
        }
    }
    Ok(())
}

fn compute_hmac_sha256_hex(secret: &str, payload: &[u8]) -> ApiResult<String> {
    let mut mac = HmacSha256::new_from_slice(secret.as_bytes())
        .map_err(|e| ApiError::Internal(format!("HMAC init failed: {e}")))?;
    mac.update(payload);
    Ok(hex::encode(mac.finalize().into_bytes()))
}

fn render_template_vars(tpl: &str, vars: &BTreeMap<String, String>) -> String {
    let mut out = tpl.to_string();
    for (k, v) in vars {
        out = out.replace(&format!("{{{{ {k} }}}}"), v);
        out = out.replace(&format!("{{{{{k}}}}}"), v);
        out = out.replace(&format!("<%= {k} %>"), v);
        out = out.replace(&format!("<%={k}%>"), v);
        let upper = k.to_ascii_uppercase();
        out = out.replace(&format!("<%= {upper} %>"), v);
        out = out.replace(&format!("<%={upper}%>"), v);
        out = out.replace(&format!("<%= USER.{k} %>"), v);
    }
    out
}

fn slugify_template_code(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    let mut prev_sep = false;
    for ch in raw.chars() {
        if ch.is_ascii_alphanumeric() {
            out.push(ch.to_ascii_lowercase());
            prev_sep = false;
        } else if (ch == '-' || ch == '_' || ch.is_whitespace()) && !prev_sep && !out.is_empty() {
            out.push('_');
            prev_sep = true;
        }
    }
    out.trim_end_matches('_').to_string()
}

fn strip_html_tags(html: &str) -> String {
    let mut out = String::with_capacity(html.len());
    let mut in_tag = false;
    for ch in html.chars() {
        match ch {
            '<' => in_tag = true,
            '>' => {
                in_tag = false;
                out.push(' ');
            }
            _ if !in_tag => out.push(ch),
            _ => {}
        }
    }
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn percent_encode_component(input: &str) -> String {
    let mut out = String::with_capacity(input.len() + 8);
    for b in input.as_bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(*b as char);
            }
            _ => {
                out.push('%');
                out.push_str(&format!("{:02X}", b));
            }
        }
    }
    out
}

fn parse_csv_cell_for_field(field: &FieldDefinition, raw: &str) -> serde_json::Value {
    let unescaped = raw.strip_prefix('\'').unwrap_or(raw);
    match field.field_type {
        FieldType::Integer => unescaped
            .parse::<i64>()
            .map(serde_json::Value::from)
            .unwrap_or_else(|_| serde_json::Value::String(unescaped.to_string())),
        FieldType::Float | FieldType::Decimal => unescaped
            .parse::<f64>()
            .map(serde_json::Value::from)
            .unwrap_or_else(|_| serde_json::Value::String(unescaped.to_string())),
        FieldType::Boolean => serde_json::Value::Bool(matches!(
            unescaped.to_ascii_lowercase().as_str(),
            "true" | "1" | "yes"
        )),
        FieldType::Json | FieldType::Blocks => serde_json::from_str(unescaped)
            .unwrap_or_else(|_| serde_json::Value::String(unescaped.to_string())),
        _ => serde_json::Value::String(unescaped.to_string()),
    }
}

fn convert_strapi_v5_schema(raw: &serde_json::Value) -> Option<ContentTypeSchema> {
    let uid = raw.get("uid")?.as_str()?.to_string();
    let kind_str = raw
        .get("kind")
        .and_then(|v| v.as_str())
        .unwrap_or("collectionType");
    let kind = match kind_str {
        "singleType" => ContentKind::SingleType,
        "component" => ContentKind::Component,
        _ => ContentKind::CollectionType,
    };

    let info = raw.get("info").and_then(|v| v.as_object());
    let singular_name = info
        .and_then(|i| i.get("singularName"))
        .or_else(|| raw.get("singularName"))
        .and_then(|v| v.as_str())
        .unwrap_or("item")
        .to_string();
    let plural_name = info
        .and_then(|i| i.get("pluralName"))
        .or_else(|| raw.get("pluralName"))
        .and_then(|v| v.as_str())
        .unwrap_or("items")
        .to_string();
    let display_name = info
        .and_then(|i| i.get("displayName"))
        .or_else(|| raw.get("displayName"))
        .and_then(|v| v.as_str())
        .unwrap_or(&singular_name)
        .to_string();

    let draft_and_publish = raw
        .get("options")
        .and_then(|o| o.get("draftAndPublish"))
        .and_then(|v| v.as_bool())
        .unwrap_or(true);
    let i18n_enabled = raw
        .get("pluginOptions")
        .and_then(|p| p.get("i18n"))
        .and_then(|i| i.get("localized"))
        .and_then(|v| v.as_bool())
        .unwrap_or(false);

    let mut fields = Vec::new();
    if let Some(attrs) = raw.get("attributes").and_then(|v| v.as_object()) {
        for (name, attr) in attrs {
            let t_str = attr.get("type").and_then(|v| v.as_str()).unwrap_or("string");
            let Some(field_type) = FieldType::parse_str(t_str) else {
                continue;
            };
            if !field_type.has_physical_column() {
                continue;
            }
            let required = attr
                .get("required")
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            let unique = attr
                .get("unique")
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            let localized = attr
                .get("pluginOptions")
                .and_then(|p| p.get("i18n"))
                .and_then(|i| i.get("localized"))
                .and_then(|v| v.as_bool())
                .unwrap_or(false);

            fields.push(FieldDefinition {
                name: name.clone(),
                field_type,
                required,
                unique,
                localized,
                private: attr.get("private").and_then(|v| v.as_bool()).unwrap_or(false),
                default_value: attr.get("default").cloned(),
                validation: FieldValidation::default(),
                relation: None,
                component: None,
                custom_field_uid: None,
            });
        }
    }

    Some(ContentTypeSchema {
        uid,
        kind,
        category: raw.get("category").and_then(|v| v.as_str()).map(String::from),
        singular_name,
        plural_name,
        display_name,
        description: String::new(),
        icon: "file-text".to_string(),
        draft_and_publish,
        i18n_enabled,
        plugin_options: serde_json::json!({}),
        options: serde_json::json!({}),
        fields,
        created_at: String::new(),
        updated_at: String::new(),
    })
}

use argon2::password_hash::rand_core::OsRng;
use argon2::password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString};
use argon2::Argon2;
use chrono::{Duration as ChronoDuration, Utc};
use cms_core::{
    Actor, AdminRoleDto, AdminUserDto, ApiError, ApiResult, ApiTokenDto, AppConfig,
    AuthTokenResponse, CacheBackend, CreatedTokenDto, InvalidationEvent, PermissionRule,
    PubSubBackend, TokenType,
};
use cms_db::AuthRepository;
use jsonwebtoken::{decode, encode, Algorithm, DecodingKey, EncodingKey, Header, Validation};
use rand::RngCore;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::sync::Arc;
use std::time::Duration;

const ACCESS_TOKEN_TTL_SECS: i64 = 15 * 60; // 15 minutes
const REFRESH_TOKEN_TTL_DAYS: i64 = 30;
const TOKEN_CACHE_TTL_SECS: u64 = 60;

#[derive(Debug, Serialize, Deserialize)]
struct AccessClaims {
    sub: String,
    email: String,
    typ: String,
    iat: usize,
    exp: usize,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegisterAdminInput {
    pub email: String,
    pub password: String,
    pub firstname: String,
    #[serde(default)]
    pub lastname: String,
    #[serde(default)]
    pub username: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LoginInput {
    pub email: String,
    pub password: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateAdminUserInput {
    pub email: String,
    pub password: String,
    pub firstname: String,
    #[serde(default)]
    pub lastname: String,
    #[serde(default)]
    pub username: Option<String>,
    #[serde(default = "default_true")]
    pub is_active: bool,
    #[serde(default)]
    pub role_ids: Vec<String>,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateAdminUserInput {
    pub firstname: Option<String>,
    pub lastname: Option<String>,
    pub email: Option<String>,
    pub username: Option<String>,
    pub is_active: Option<bool>,
    pub current_password: Option<String>,
    pub password: Option<String>,
    pub role_ids: Option<Vec<String>>,
    pub interface_language: Option<String>,
    pub interface_mode: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertRoleInput {
    pub name: String,
    #[serde(default)]
    pub description: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateTokenInput {
    pub name: String,
    #[serde(default)]
    pub description: String,
    #[serde(rename = "type")]
    pub token_type: TokenType,
    pub lifespan_ms: Option<i64>,
    #[serde(default)]
    pub permissions: Vec<PermissionRule>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateTokenInput {
    pub name: String,
    #[serde(default)]
    pub description: String,
    #[serde(rename = "type")]
    pub token_type: TokenType,
    #[serde(default)]
    pub permissions: Vec<PermissionRule>,
}

#[derive(Clone)]
pub struct AuthService {
    repo: AuthRepository,
    config: Arc<AppConfig>,
    cache: Arc<dyn CacheBackend>,
    pubsub: Arc<dyn PubSubBackend>,
}

impl AuthService {
    pub fn new(
        repo: AuthRepository,
        config: Arc<AppConfig>,
        cache: Arc<dyn CacheBackend>,
        pubsub: Arc<dyn PubSubBackend>,
    ) -> Self {
        Self {
            repo,
            config,
            cache,
            pubsub,
        }
    }

    pub async fn register_first_admin(
        &self,
        input: RegisterAdminInput,
        user_agent: Option<&str>,
        ip: Option<&str>,
    ) -> ApiResult<AuthTokenResponse> {
        validate_email(&input.email)?;
        validate_password(&input.password)?;
        if input.firstname.trim().is_empty() {
            return Err(ApiError::Validation {
                message: "First name is required".into(),
                details: serde_json::json!({ "field": "firstname" }),
            });
        }

        let pw_hash = hash_password(&input.password)?;
        let user = self
            .repo
            .create_first_admin_atomic(
                input.email.trim(),
                input.username.as_deref(),
                &pw_hash,
                input.firstname.trim(),
                input.lastname.trim(),
            )
            .await?;

        self.issue_admin_session(user, user_agent, ip).await
    }

    pub async fn login_admin(
        &self,
        input: LoginInput,
        user_agent: Option<&str>,
        ip: Option<&str>,
    ) -> ApiResult<AuthTokenResponse> {
        let Some(rec) = self
            .repo
            .find_admin_record_by_email(input.email.trim())
            .await?
        else {
            return Err(ApiError::Unauthorized(
                "Invalid email or password".to_string(),
            ));
        };

        if !rec.is_active {
            return Err(ApiError::Forbidden(
                "Administrator account is deactivated".to_string(),
            ));
        }

        if !verify_password(&input.password, &rec.password_hash)? {
            return Err(ApiError::Unauthorized(
                "Invalid email or password".to_string(),
            ));
        }

        let _ = self.repo.touch_last_login(&rec.id).await;
        let user = self
            .repo
            .find_admin_dto_by_id(&rec.id)
            .await?
            .ok_or_else(|| ApiError::Unauthorized("Invalid email or password".to_string()))?;

        self.issue_admin_session(user, user_agent, ip).await
    }

    pub async fn refresh_admin_token(
        &self,
        refresh_token: &str,
        user_agent: Option<&str>,
        ip: Option<&str>,
    ) -> ApiResult<AuthTokenResponse> {
        let hash = sha256_hex(refresh_token);
        let Some(session) = self.repo.find_session_by_hash(&hash).await? else {
            return Err(ApiError::Unauthorized("Invalid or expired refresh token".to_string()));
        };

        // Always delete used refresh token (rotation)
        self.repo.delete_session_by_hash(&hash).await?;

        let expires = chrono::DateTime::parse_from_rfc3339(&session.expires_at)
            .map_err(|_| ApiError::Unauthorized("Invalid session timestamp".to_string()))?;
        if expires.with_timezone(&Utc) <= Utc::now() {
            return Err(ApiError::Unauthorized("Refresh token has expired".to_string()));
        }

        let Some(user) = self.repo.find_admin_dto_by_id(&session.user_id).await? else {
            return Err(ApiError::Unauthorized("User account no longer exists".to_string()));
        };
        if !user.is_active {
            return Err(ApiError::Forbidden("Account is deactivated".to_string()));
        }

        self.issue_admin_session(user, user_agent, ip).await
    }

    pub async fn logout(&self, refresh_token: &str) -> ApiResult<()> {
        let hash = sha256_hex(refresh_token);
        self.repo.delete_session_by_hash(&hash).await
    }

    pub async fn resolve_bearer_actor(&self, bearer: &str) -> ApiResult<Actor> {
        let token = bearer.trim();
        if token.is_empty() {
            return Err(ApiError::Unauthorized("Missing bearer token".to_string()));
        }

        if token.starts_with("rapi_api_") {
            return self.resolve_static_token(false, token).await;
        }
        if token.starts_with("rapi_adm_") {
            return self.resolve_static_token(true, token).await;
        }

        // Otherwise verify as Admin Access JWT
        let mut validation = Validation::new(Algorithm::HS256);
        validation.validate_exp = true;
        let data = decode::<AccessClaims>(
            token,
            &DecodingKey::from_secret(self.config.jwt_secret.as_bytes()),
            &validation,
        )
        .map_err(|_| ApiError::Unauthorized("Invalid or expired access token".to_string()))?;

        if data.claims.typ == "end_user" {
            let Some((email, role_id, blocked)) = self
                .repo
                .find_end_user_jwt_context(&data.claims.sub)
                .await?
            else {
                return Err(ApiError::Unauthorized("End user not found".to_string()));
            };
            if blocked {
                return Err(ApiError::Forbidden("End-user account is blocked".to_string()));
            }
            let permissions = self
                .repo
                .get_subject_permissions("user_role", &role_id)
                .await?;
            return Ok(Actor::EndUser {
                user_id: data.claims.sub,
                email,
                role_id,
                permissions,
            });
        }

        if data.claims.typ != "admin_access" {
            return Err(ApiError::Unauthorized("Invalid token type".to_string()));
        }

        let Some(user) = self.repo.find_admin_dto_by_id(&data.claims.sub).await? else {
            return Err(ApiError::Unauthorized("User not found".to_string()));
        };
        if !user.is_active {
            return Err(ApiError::Forbidden("Account is deactivated".to_string()));
        }

        let permissions = if user.is_super_admin {
            vec![]
        } else {
            self.repo.get_user_effective_permissions(&user.id).await?
        };

        Ok(Actor::AdminUser {
            user_id: user.id,
            email: user.email,
            is_super_admin: user.is_super_admin,
            role_ids: user.roles.into_iter().map(|r| r.id).collect(),
            permissions,
        })
    }

    pub async fn resolve_public_actor(&self) -> ApiResult<Actor> {
        let permissions = self
            .repo
            .get_subject_permissions("public", "urole_public")
            .await?;
        Ok(Actor::Public { permissions })
    }

    async fn resolve_static_token(&self, is_admin: bool, raw_token: &str) -> ApiResult<Actor> {
        let hash = sha256_hex(raw_token);
        let cache_key = format!("rapi:token:{hash}");

        if let Ok(Some(cached)) = self.cache.get(&cache_key).await {
            if let Ok(actor) = serde_json::from_str::<Actor>(&cached) {
                return Ok(actor);
            }
        }

        let Some(tok) = self.repo.find_token_by_hash(is_admin, &hash).await? else {
            return Err(ApiError::Unauthorized("Invalid API token".to_string()));
        };

        if let Some(exp_str) = &tok.expires_at {
            if let Ok(exp) = chrono::DateTime::parse_from_rfc3339(exp_str) {
                if exp.with_timezone(&Utc) <= Utc::now() {
                    return Err(ApiError::Unauthorized("API token has expired".to_string()));
                }
            }
        }

        let _ = self.repo.touch_token_last_used(is_admin, &tok.id).await;

        let actor = if is_admin {
            Actor::AdminToken {
                token_id: tok.id,
                name: tok.name,
                token_type: tok.token_type,
                permissions: tok.permissions,
            }
        } else {
            Actor::ApiToken {
                token_id: tok.id,
                name: tok.name,
                token_type: tok.token_type,
                permissions: tok.permissions,
            }
        };

        if let Ok(serialized) = serde_json::to_string(&actor) {
            let _ = self
                .cache
                .set(
                    &cache_key,
                    &serialized,
                    Some(Duration::from_secs(TOKEN_CACHE_TTL_SECS)),
                )
                .await;
        }

        Ok(actor)
    }

    /// Sliding/fixed window rate limiter backed by CacheBackend (local or Redis).
    pub async fn check_rate_limit(
        &self,
        scope: &str,
        key: &str,
        limit: u32,
        window_secs: u64,
    ) -> ApiResult<()> {
        let cache_key = format!("rapi:rl:{scope}:{key}");
        let current: u32 = self
            .cache
            .get(&cache_key)
            .await?
            .and_then(|v| v.parse::<u32>().ok())
            .unwrap_or(0);

        if current >= limit {
            return Err(ApiError::RateLimited(
                "Too many requests. Please wait a minute before trying again.".to_string(),
            ));
        }

        self.cache
            .set(
                &cache_key,
                &(current + 1).to_string(),
                Some(Duration::from_secs(window_secs)),
            )
            .await?;
        Ok(())
    }

    // --- Admin Users ---

    pub async fn get_admin_profile(&self, user_id: &str) -> ApiResult<(AdminUserDto, Vec<PermissionRule>)> {
        let user = self
            .repo
            .find_admin_dto_by_id(user_id)
            .await?
            .ok_or_else(|| ApiError::NotFound("Admin user not found".to_string()))?;
        let perms = if user.is_super_admin {
            vec![PermissionRule {
                action: "*".into(),
                target_uid: None,
                fields: vec![],
            }]
        } else {
            self.repo.get_user_effective_permissions(&user.id).await?
        };
        Ok((user, perms))
    }

    pub async fn list_admin_users(&self) -> ApiResult<Vec<AdminUserDto>> {
        self.repo.list_admin_users().await
    }

    pub async fn create_admin_user(&self, input: CreateAdminUserInput) -> ApiResult<AdminUserDto> {
        validate_email(&input.email)?;
        validate_password(&input.password)?;
        if input.firstname.trim().is_empty() {
            return Err(ApiError::Validation {
                message: "First name is required".into(),
                details: serde_json::json!({ "field": "firstname" }),
            });
        }
        let pw_hash = hash_password(&input.password)?;
        let role_ids = if input.role_ids.is_empty() {
            vec!["role_author".to_string()]
        } else {
            input.role_ids
        };
        let is_super = role_ids.iter().any(|r| r == "role_super_admin");
        self.repo
            .create_admin_user(
                input.email.trim(),
                input.username.as_deref(),
                &pw_hash,
                input.firstname.trim(),
                input.lastname.trim(),
                input.is_active,
                is_super,
                &role_ids,
            )
            .await
    }

    pub async fn update_admin_user(
        &self,
        id: &str,
        input: UpdateAdminUserInput,
    ) -> ApiResult<AdminUserDto> {
        let Some(existing) = self.repo.find_admin_record_by_id(id).await? else {
            return Err(ApiError::NotFound(format!("Admin user '{id}' not found")));
        };

        // Guard against removing or deactivating the last active Super Admin
        let removing_super_role = input
            .role_ids
            .as_ref()
            .is_some_and(|roles| !roles.iter().any(|r| r == "role_super_admin"));
        let deactivating = input.is_active == Some(false);

        if existing.is_super_admin
            && existing.is_active
            && (removing_super_role || deactivating)
            && self.repo.count_active_super_admins().await? <= 1
        {
            return Err(ApiError::BadRequest(
                "Cannot demote or deactivate the last active Super Admin".to_string(),
            ));
        }

        let pw_hash = match input.password.as_deref().filter(|p| !p.is_empty()) {
            Some(pw) => {
                if let Some(current_pw) = input.current_password.as_deref() {
                    if !existing.password_hash.is_empty()
                        && !verify_password(current_pw, &existing.password_hash)?
                    {
                        return Err(ApiError::BadRequest(
                            "Current password is incorrect".to_string(),
                        ));
                    }
                }
                validate_password(pw)?;
                Some(hash_password(pw)?)
            }
            None => None,
        };

        let updated = self
            .repo
            .update_admin_user(
                id,
                input.firstname.as_deref(),
                input.lastname.as_deref(),
                input.email.as_deref(),
                input.username.as_deref(),
                input.is_active,
                pw_hash.as_deref(),
                input.role_ids.as_deref(),
                input.interface_language.as_deref(),
                input.interface_mode.as_deref(),
            )
            .await?;

        // Revoke active refresh sessions whenever password changes or account is deactivated
        if pw_hash.is_some() || deactivating {
            let _ = self.repo.delete_sessions_for_user("admin", id).await;
        }

        Ok(updated)
    }

    pub async fn delete_admin_user(&self, id: &str, acting_user_id: Option<&str>) -> ApiResult<()> {
        if acting_user_id == Some(id) {
            return Err(ApiError::BadRequest(
                "You cannot delete your own administrator account".to_string(),
            ));
        }
        if let Some(existing) = self.repo.find_admin_record_by_id(id).await? {
            if existing.is_super_admin
                && existing.is_active
                && self.repo.count_active_super_admins().await? <= 1
            {
                return Err(ApiError::BadRequest(
                    "Cannot delete the last active Super Admin".to_string(),
                ));
            }
        }
        self.repo.delete_sessions_for_user("admin", id).await?;
        self.repo.delete_admin_user(id).await
    }

    // --- Roles & Permissions ---

    pub async fn list_roles(&self) -> ApiResult<Vec<AdminRoleDto>> {
        self.repo.list_roles().await
    }

    pub async fn create_role(&self, input: UpsertRoleInput) -> ApiResult<AdminRoleDto> {
        if input.name.trim().is_empty() {
            return Err(ApiError::Validation {
                message: "Role name is required".into(),
                details: serde_json::json!({ "field": "name" }),
            });
        }
        self.repo
            .create_role(input.name.trim(), input.description.trim())
            .await
    }

    pub async fn update_role(&self, id: &str, input: UpsertRoleInput) -> ApiResult<AdminRoleDto> {
        if input.name.trim().is_empty() {
            return Err(ApiError::Validation {
                message: "Role name is required".into(),
                details: serde_json::json!({ "field": "name" }),
            });
        }
        self.repo
            .update_role(id, input.name.trim(), input.description.trim())
            .await
    }

    pub async fn delete_role(&self, id: &str) -> ApiResult<()> {
        self.repo.delete_role(id).await
    }

    pub async fn get_role_permissions(&self, role_id: &str) -> ApiResult<Vec<PermissionRule>> {
        self.repo
            .get_subject_permissions("admin_role", role_id)
            .await
    }

    pub async fn update_role_permissions(
        &self,
        role_id: &str,
        rules: &[PermissionRule],
    ) -> ApiResult<Vec<PermissionRule>> {
        if !self.repo.role_exists(role_id).await? {
            return Err(ApiError::NotFound(format!("Role '{role_id}' not found")));
        }
        let updated = self
            .repo
            .replace_subject_permissions("admin_role", role_id, rules)
            .await?;
        let _ = self
            .pubsub
            .publish(InvalidationEvent::PermissionsUpdated {
                subject: format!("admin_role:{role_id}"),
            })
            .await;
        Ok(updated)
    }

    pub async fn get_public_permissions(&self) -> ApiResult<Vec<PermissionRule>> {
        self.repo
            .get_subject_permissions("public", "urole_public")
            .await
    }

    pub async fn update_public_permissions(
        &self,
        rules: &[PermissionRule],
    ) -> ApiResult<Vec<PermissionRule>> {
        self.repo
            .replace_subject_permissions("public", "urole_public", rules)
            .await
    }

    pub async fn get_user_role_permissions(&self, role_id: &str) -> ApiResult<Vec<PermissionRule>> {
        if role_id == "urole_public" {
            return self.get_public_permissions().await;
        }
        self.repo
            .get_subject_permissions("user_role", role_id)
            .await
    }

    pub async fn update_user_role_permissions(
        &self,
        role_id: &str,
        rules: &[PermissionRule],
    ) -> ApiResult<Vec<PermissionRule>> {
        if role_id == "urole_public" {
            return self.update_public_permissions(rules).await;
        }
        self.repo
            .replace_subject_permissions("user_role", role_id, rules)
            .await
    }

    /// Issues a signed HS256 JWT (`typ: "end_user"`, 7-day default expiry matching Strapi users-permissions).
    pub fn issue_end_user_jwt(&self, user_id: &str, email: &str) -> ApiResult<String> {
        let now = Utc::now().timestamp() as usize;
        let claims = AccessClaims {
            sub: user_id.to_string(),
            email: email.to_string(),
            typ: "end_user".to_string(),
            iat: now,
            exp: now + (7 * 24 * 3600),
        };
        encode(
            &Header::new(Algorithm::HS256),
            &claims,
            &EncodingKey::from_secret(self.config.jwt_secret.as_bytes()),
        )
        .map_err(|e| ApiError::Internal(format!("JWT encode failed: {e}")))
    }

    // --- API Tokens & Admin Tokens ---

    pub async fn list_tokens(&self, is_admin_token: bool) -> ApiResult<Vec<ApiTokenDto>> {
        self.repo.list_tokens(is_admin_token).await
    }

    pub async fn create_token(
        &self,
        is_admin_token: bool,
        admin_user_id: Option<&str>,
        input: CreateTokenInput,
    ) -> ApiResult<CreatedTokenDto> {
        if input.name.trim().is_empty() {
            return Err(ApiError::Validation {
                message: "Token name is required".into(),
                details: serde_json::json!({ "field": "name" }),
            });
        }
        let prefix = if is_admin_token { "rapi_adm_" } else { "rapi_api_" };
        let raw_key = format!("{prefix}{}", random_hex_32());
        let key_hash = sha256_hex(&raw_key);

        let expires_at = input
            .lifespan_ms
            .filter(|ms| *ms > 0)
            .map(|ms| (Utc::now() + ChronoDuration::milliseconds(ms)).to_rfc3339());

        let token = self
            .repo
            .create_token(
                is_admin_token,
                input.name.trim(),
                input.description.trim(),
                input.token_type,
                &key_hash,
                admin_user_id,
                input.lifespan_ms,
                expires_at.as_deref(),
                &input.permissions,
            )
            .await?;

        Ok(CreatedTokenDto {
            access_key: raw_key,
            token,
        })
    }

    pub async fn delete_token(&self, is_admin_token: bool, id: &str) -> ApiResult<()> {
        let hash = self.repo.delete_token(is_admin_token, id).await?;
        // Immediately evict revoked token from cache so it cannot be used during TTL window
        let _ = self.cache.delete(&format!("rapi:token:{hash}")).await;
        Ok(())
    }

    pub async fn update_token(
        &self,
        is_admin_token: bool,
        id: &str,
        input: UpdateTokenInput,
    ) -> ApiResult<ApiTokenDto> {
        if input.name.trim().is_empty() {
            return Err(ApiError::Validation {
                message: "Token name is required".into(),
                details: serde_json::json!({ "field": "name" }),
            });
        }
        let (updated, hash) = self
            .repo
            .update_token(
                is_admin_token,
                id,
                input.name.trim(),
                input.description.trim(),
                input.token_type,
                &input.permissions,
            )
            .await?;
        let _ = self.cache.delete(&format!("rapi:token:{hash}")).await;
        Ok(updated)
    }

    pub async fn regenerate_token(
        &self,
        is_admin_token: bool,
        id: &str,
    ) -> ApiResult<CreatedTokenDto> {
        let prefix = if is_admin_token { "rapi_adm_" } else { "rapi_api_" };
        let raw_key = format!("{prefix}{}", random_hex_32());
        let new_hash = sha256_hex(&raw_key);
        let (token, old_hash) = self
            .repo
            .regenerate_token_hash(is_admin_token, id, &new_hash)
            .await?;
        let _ = self.cache.delete(&format!("rapi:token:{old_hash}")).await;
        Ok(CreatedTokenDto {
            access_key: raw_key,
            token,
        })
    }

    pub async fn login_admin_by_sso_email(
        &self,
        email: &str,
        user_agent: Option<&str>,
        ip: Option<&str>,
    ) -> ApiResult<AuthTokenResponse> {
        let clean_email = email.trim().to_lowercase();
        let Some(rec) = self.repo.find_admin_record_by_email(&clean_email).await? else {
            return Err(ApiError::Forbidden(format!(
                "No administrator account found for '{clean_email}'."
            )));
        };
        if !rec.is_active {
            return Err(ApiError::Forbidden(
                "This administrator account is disabled.".into(),
            ));
        }
        let dto = self
            .repo
            .find_admin_dto_by_id(&rec.id)
            .await?
            .ok_or_else(|| ApiError::NotFound("Admin user not found".into()))?;
        self.issue_admin_session(dto, user_agent, ip).await
    }

    pub async fn store_sso_cache(&self, key: &str, value: &str, ttl_secs: u64) -> ApiResult<()> {
        self.cache
            .set(key, value, Some(Duration::from_secs(ttl_secs)))
            .await
    }

    pub async fn consume_sso_cache(&self, key: &str) -> ApiResult<Option<String>> {
        let val = self.cache.get(key).await?;
        if val.is_some() {
            let _ = self.cache.delete(key).await;
        }
        Ok(val)
    }

    pub async fn list_admin_sessions(
        &self,
        user_id: &str,
        current_refresh_token: Option<&str>,
    ) -> ApiResult<Vec<cms_core::AdminSessionDto>> {
        let hash = current_refresh_token.map(sha256_hex);
        self.repo
            .list_admin_sessions(user_id, hash.as_deref())
            .await
    }

    pub async fn revoke_admin_session(&self, user_id: &str, session_id: &str) -> ApiResult<()> {
        self.repo.delete_admin_session_by_id(user_id, session_id).await
    }

    pub async fn revoke_other_admin_sessions(
        &self,
        user_id: &str,
        current_refresh_token: &str,
    ) -> ApiResult<()> {
        let hash = sha256_hex(current_refresh_token);
        self.repo.delete_other_admin_sessions(user_id, &hash).await
    }

    pub async fn revoke_all_admin_sessions(&self, user_id: &str) -> ApiResult<()> {
        self.repo.delete_sessions_for_user("admin", user_id).await
    }

    // --- Helpers ---

    async fn issue_admin_session(
        &self,
        user: AdminUserDto,
        user_agent: Option<&str>,
        ip: Option<&str>,
    ) -> ApiResult<AuthTokenResponse> {
        let now = Utc::now();
        let exp = (now + ChronoDuration::seconds(ACCESS_TOKEN_TTL_SECS)).timestamp() as usize;
        let claims = AccessClaims {
            sub: user.id.clone(),
            email: user.email.clone(),
            typ: "admin_access".to_string(),
            iat: now.timestamp() as usize,
            exp,
        };

        let access_token = encode(
            &Header::new(Algorithm::HS256),
            &claims,
            &EncodingKey::from_secret(self.config.jwt_secret.as_bytes()),
        )
        .map_err(|e| ApiError::Internal(format!("JWT sign failed: {e}")))?;

        let refresh_token = format!("rapi_rt_{}", random_hex_32());
        let refresh_hash = sha256_hex(&refresh_token);
        let refresh_exp = (now + ChronoDuration::days(REFRESH_TOKEN_TTL_DAYS)).to_rfc3339();

        self.repo
            .create_session("admin", &user.id, &refresh_hash, &refresh_exp, user_agent, ip)
            .await?;

        let permissions = if user.is_super_admin {
            vec![PermissionRule {
                action: "*".into(),
                target_uid: None,
                fields: vec![],
            }]
        } else {
            self.repo.get_user_effective_permissions(&user.id).await?
        };

        Ok(AuthTokenResponse {
            token: access_token,
            refresh_token,
            user,
            permissions,
        })
    }
}

pub(crate) fn hash_password(password: &str) -> ApiResult<String> {
    let salt = SaltString::generate(&mut OsRng);
    Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map(|h| h.to_string())
        .map_err(|e| ApiError::Internal(format!("Password hashing failed: {e}")))
}

pub(crate) fn verify_password(password: &str, stored_hash: &str) -> ApiResult<bool> {
    let parsed = PasswordHash::new(stored_hash)
        .map_err(|e| ApiError::Internal(format!("Invalid stored password hash: {e}")))?;
    Ok(Argon2::default()
        .verify_password(password.as_bytes(), &parsed)
        .is_ok())
}

pub(crate) fn random_hex_32() -> String {
    let mut bytes = [0u8; 32];
    OsRng.fill_bytes(&mut bytes);
    hex::encode(bytes)
}

pub(crate) fn sha256_hex(input: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(input.as_bytes());
    hex::encode(hasher.finalize())
}

pub(crate) fn validate_email(email: &str) -> ApiResult<()> {
    let trimmed = email.trim();
    if trimmed.len() < 5 || !trimmed.contains('@') || !trimmed.contains('.') {
        return Err(ApiError::Validation {
            message: "Enter a valid email address".into(),
            details: serde_json::json!({ "field": "email" }),
        });
    }
    Ok(())
}

pub(crate) fn validate_password(password: &str) -> ApiResult<()> {
    if password.len() < 8 {
        return Err(ApiError::Validation {
            message: "Password must be at least 8 characters long".into(),
            details: serde_json::json!({ "field": "password" }),
        });
    }
    Ok(())
}

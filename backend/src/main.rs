use argon2::{
    password_hash::SaltString, Argon2, PasswordHash, PasswordHasher, PasswordVerifier,
};
use axum::{
    body::Body,
    extract::{Extension, Path, Query, State},
    http::{header::AUTHORIZATION, Request, StatusCode},
    middleware::{from_fn_with_state, Next},
    response::{IntoResponse, Response},
    routing::{get, patch, post},
    Json, Router,
};
use chrono::{NaiveDate, NaiveTime, Utc};
use jsonwebtoken::{decode, encode, Algorithm, DecodingKey, EncodingKey, Header, Validation};
use rand_core::OsRng;
use serde::{Deserialize, Serialize};
use sqlx::{
    error::ErrorKind,
    sqlite::{SqliteConnectOptions, SqliteConnection, SqlitePoolOptions},
    FromRow, SqlitePool,
};
use std::{env, str::FromStr};
use tower_http::{
    cors::{Any, CorsLayer},
    services::{ServeDir, ServeFile},
};
use uuid::Uuid;

const MINUTES_PER_DAY: i64 = 480;
const TOKEN_TTL_SECONDS: i64 = 60 * 60 * 24 * 7;

type AppResult<T> = Result<T, AppError>;

#[derive(Debug)]
struct AppError(StatusCode, String);

impl AppError {
    fn bad_request(message: impl Into<String>) -> Self {
        Self(StatusCode::BAD_REQUEST, message.into())
    }

    fn unauthorized(message: impl Into<String>) -> Self {
        Self(StatusCode::UNAUTHORIZED, message.into())
    }

    fn forbidden(message: impl Into<String>) -> Self {
        Self(StatusCode::FORBIDDEN, message.into())
    }

    fn not_found(message: impl Into<String>) -> Self {
        Self(StatusCode::NOT_FOUND, message.into())
    }

    fn conflict(message: impl Into<String>) -> Self {
        Self(StatusCode::CONFLICT, message.into())
    }

    fn internal(message: impl Into<String>) -> Self {
        Self(StatusCode::INTERNAL_SERVER_ERROR, message.into())
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        (self.0, Json(serde_json::json!({ "error": self.1 }))).into_response()
    }
}

impl From<sqlx::Error> for AppError {
    fn from(error: sqlx::Error) -> Self {
        eprintln!("database error: {error}");
        Self::internal("Database error")
    }
}

impl From<std::io::Error> for AppError {
    fn from(error: std::io::Error) -> Self {
        Self::internal(format!("I/O error: {error}"))
    }
}

#[derive(Clone)]
struct AppState {
    db: SqlitePool,
    jwt_secret: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
enum Role {
    Admin,
    User,
}

impl Role {
    fn as_str(self) -> &'static str {
        match self {
            Role::Admin => "admin",
            Role::User => "user",
        }
    }

    fn parse(value: &str) -> AppResult<Self> {
        match value {
            "admin" => Ok(Role::Admin),
            "user" => Ok(Role::User),
            _ => Err(AppError::internal("Invalid role stored in database")),
        }
    }
}

#[derive(Debug, Serialize, Deserialize)]
struct Claims {
    sub: String,
    role: Role,
    ver: i64,
    iat: i64,
    exp: i64,
}

#[derive(Clone)]
struct AuthUser {
    id: String,
    role: Role,
}

fn require_admin(auth: &AuthUser) -> AppResult<()> {
    if auth.role == Role::Admin {
        Ok(())
    } else {
        Err(AppError::forbidden("Admin access required"))
    }
}

#[derive(Debug, FromRow)]
struct UserRow {
    id: String,
    username: String,
    password_hash: String,
    full_name: String,
    role: String,
    active: i64,
    token_version: i64,
    created_at: String,
}

#[derive(Debug, FromRow)]
struct UserListRow {
    id: String,
    username: String,
    full_name: String,
    role: String,
    active: i64,
    created_at: String,
    balance_days: Option<i64>,
    remainder_minutes: Option<i64>,
    total_earned_days: Option<i64>,
}

#[derive(Debug, FromRow)]
struct UserAuthRow {
    id: String,
    role: String,
    active: i64,
    token_version: i64,
}

#[derive(Debug, FromRow)]
struct LeaveRow {
    balance_days: i64,
    remainder_minutes: i64,
    total_earned_days: i64,
    updated_at: String,
}

#[derive(Debug, FromRow)]
struct WorkSessionRow {
    id: String,
    user_id: String,
    user_name: String,
    work_date: String,
    start_time: String,
    end_time: String,
    minutes: i64,
    note: Option<String>,
    created_at: String,
}

#[derive(Debug, FromRow)]
struct SumRow {
    total: i64,
}

#[derive(Debug, Serialize)]
struct UserDto {
    id: String,
    username: String,
    full_name: String,
    role: Role,
    active: bool,
    created_at: String,
    leave: LeaveDto,
}

#[derive(Debug, Default, Clone, Serialize)]
struct LeaveDto {
    balance_days: i64,
    remainder_minutes: i64,
    total_earned_days: i64,
    updated_at: String,
}

#[derive(Debug, Serialize)]
struct WorkSessionDto {
    id: String,
    user_id: String,
    user_name: String,
    work_date: String,
    start_time: String,
    end_time: String,
    minutes: i64,
    note: Option<String>,
    created_at: String,
}

#[derive(Debug, Serialize)]
struct DashboardDto {
    leave: LeaveDto,
    this_month_minutes: i64,
    total_minutes: i64,
    sessions_count: i64,
    recent_sessions: Vec<WorkSessionDto>,
}

#[derive(Debug, Deserialize)]
struct LoginRequest {
    username: String,
    password: String,
}

#[derive(Debug, Serialize)]
struct LoginResponse {
    token: String,
    user: UserDto,
}

#[derive(Debug, Deserialize)]
struct CreateUserRequest {
    username: String,
    password: String,
    full_name: String,
    role: Role,
}

#[derive(Debug, Deserialize)]
struct UpdateUserRequest {
    full_name: Option<String>,
    role: Option<Role>,
    active: Option<bool>,
}

#[derive(Debug, Deserialize)]
struct PasswordRequest {
    current_password: Option<String>,
    new_password: String,
}

#[derive(Debug, Deserialize)]
struct AdjustmentRequest {
    days: i64,
    reason: String,
}

#[derive(Debug, Deserialize)]
struct WorkSessionRequest {
    user_id: Option<String>,
    work_date: String,
    start_time: String,
    end_time: String,
    note: Option<String>,
}

#[derive(Debug, Deserialize)]
struct SessionQuery {
    user_id: Option<String>,
    from: Option<String>,
    to: Option<String>,
}

#[derive(Debug, Deserialize)]
struct DashboardQuery {
    user_id: Option<String>,
}

fn validate_username(value: &str) -> AppResult<String> {
    let value = value.trim().to_string();
    let valid_length = (3..=50).contains(&value.len());
    let valid_chars = value
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '.' || c == '-');
    if !valid_length || !valid_chars {
        return Err(AppError::bad_request(
            "Username must be 3-50 characters and use only letters, numbers, _, . or -",
        ));
    }
    Ok(value)
}

fn validate_password(value: &str) -> AppResult<()> {
    if value.len() < 8 {
        return Err(AppError::bad_request(
            "Password must be at least 8 characters",
        ));
    }
    Ok(())
}

fn validate_full_name(value: &str) -> AppResult<String> {
    let value = value.trim().to_string();
    if value.is_empty() || value.len() > 100 {
        return Err(AppError::bad_request(
            "Full name must be between 1 and 100 characters",
        ));
    }
    Ok(value)
}

fn validate_date(value: &str) -> AppResult<String> {
    let value = value.trim().to_string();
    NaiveDate::parse_from_str(&value, "%Y-%m-%d")
        .map_err(|_| AppError::bad_request("Date must be YYYY-MM-DD"))?;
    Ok(value)
}

fn validate_time(value: &str) -> AppResult<String> {
    let value = value.trim().to_string();
    NaiveTime::parse_from_str(&value, "%H:%M")
        .map_err(|_| AppError::bad_request("Time must be HH:MM"))?;
    Ok(value)
}

fn compute_minutes(start: &str, end: &str) -> AppResult<i64> {
    let start = NaiveTime::parse_from_str(start, "%H:%M")
        .map_err(|_| AppError::bad_request("Invalid start time"))?;
    let end = NaiveTime::parse_from_str(end, "%H:%M")
        .map_err(|_| AppError::bad_request("Invalid end time"))?;
    if start == end {
        return Err(AppError::bad_request("Start and end time must be different"));
    }
    let mut minutes = end.signed_duration_since(start).num_minutes();
    if minutes <= 0 {
        minutes += 24 * 60;
    }
    if minutes > 24 * 60 {
        return Err(AppError::bad_request("Work session cannot exceed 24 hours"));
    }
    Ok(minutes)
}

fn split_minutes(total: i64) -> (i64, i64) {
    (total.div_euclid(MINUTES_PER_DAY), total.rem_euclid(MINUTES_PER_DAY))
}

fn hash_password(password: &str) -> AppResult<String> {
    let salt = SaltString::generate(&mut OsRng);
    let hash = Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map_err(|error| AppError::internal(format!("Could not hash password: {error}")))?;
    Ok(hash.to_string())
}

fn verify_password(password: &str, hash: &str) -> bool {
    let parsed = match PasswordHash::new(hash) {
        Ok(value) => value,
        Err(_) => return false,
    };
    Argon2::default()
        .verify_password(password.as_bytes(), &parsed)
        .is_ok()
}

fn create_token(user_id: &str, role: Role, version: i64, secret: &str) -> AppResult<String> {
    let now = Utc::now().timestamp();
    let claims = Claims {
        sub: user_id.to_string(),
        role,
        ver: version,
        iat: now,
        exp: now + TOKEN_TTL_SECONDS,
    };
    encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(secret.as_bytes()),
    )
    .map_err(|error| AppError::internal(format!("Could not create token: {error}")))
}

fn leave_from_row(row: &LeaveRow) -> LeaveDto {
    LeaveDto {
        balance_days: row.balance_days,
        remainder_minutes: row.remainder_minutes,
        total_earned_days: row.total_earned_days,
        updated_at: row.updated_at.clone(),
    }
}

fn user_from_row(row: &UserRow, leave: LeaveDto) -> UserDto {
    UserDto {
        id: row.id.clone(),
        username: row.username.clone(),
        full_name: row.full_name.clone(),
        role: Role::parse(&row.role).unwrap_or(Role::User),
        active: row.active == 1,
        created_at: row.created_at.clone(),
        leave,
    }
}

fn session_from_row(row: &WorkSessionRow) -> WorkSessionDto {
    WorkSessionDto {
        id: row.id.clone(),
        user_id: row.user_id.clone(),
        user_name: row.user_name.clone(),
        work_date: row.work_date.clone(),
        start_time: row.start_time.clone(),
        end_time: row.end_time.clone(),
        minutes: row.minutes,
        note: row.note.clone(),
        created_at: row.created_at.clone(),
    }
}

async fn ensure_leave_account(conn: &mut SqliteConnection, user_id: &str) -> AppResult<()> {
    let now = Utc::now().to_rfc3339();
    sqlx::query(
        "INSERT INTO leave_accounts (user_id, balance_days, remainder_minutes, total_earned_days, updated_at)
         SELECT ?, 0, 0, 0, ?
         WHERE NOT EXISTS (SELECT 1 FROM leave_accounts WHERE user_id = ?)",
    )
    .bind(user_id)
    .bind(&now)
    .bind(user_id)
    .execute(conn)
    .await?;
    Ok(())
}

async fn fetch_leave(pool: &SqlitePool, user_id: &str) -> AppResult<Option<LeaveDto>> {
    let row: Option<LeaveRow> = sqlx::query_as(
        "SELECT balance_days, remainder_minutes, total_earned_days, updated_at
         FROM leave_accounts WHERE user_id = ?",
    )
    .bind(user_id)
    .fetch_optional(pool)
    .await?;
    Ok(row.as_ref().map(leave_from_row))
}

async fn apply_leave_delta(
    conn: &mut SqliteConnection,
    user_id: &str,
    delta_minutes: i64,
    affects_earned: bool,
) -> AppResult<LeaveDto> {
    ensure_leave_account(&mut *conn, user_id).await?;
    let row: LeaveRow = sqlx::query_as(
        "SELECT balance_days, remainder_minutes, total_earned_days, updated_at
         FROM leave_accounts WHERE user_id = ?",
    )
    .bind(user_id)
    .fetch_one(&mut *conn)
    .await?;

    let total = row
        .balance_days
        .checked_mul(MINUTES_PER_DAY)
        .and_then(|value| value.checked_add(row.remainder_minutes))
        .and_then(|value| value.checked_add(delta_minutes))
        .ok_or_else(|| AppError::bad_request("Leave balance overflow"))?;
    let (days, remainder) = split_minutes(total);
    let earned_delta = if affects_earned { days - row.balance_days } else { 0 };
    let now = Utc::now().to_rfc3339();

    sqlx::query(
        "UPDATE leave_accounts
         SET balance_days = ?, remainder_minutes = ?, total_earned_days = total_earned_days + ?, updated_at = ?
         WHERE user_id = ?",
    )
    .bind(days)
    .bind(remainder)
    .bind(earned_delta)
    .bind(&now)
    .bind(user_id)
    .execute(&mut *conn)
    .await?;

    Ok(LeaveDto {
        balance_days: days,
        remainder_minutes: remainder,
        total_earned_days: row.total_earned_days.saturating_add(earned_delta),
        updated_at: now,
    })
}

async fn fetch_user_dto(pool: &SqlitePool, user_id: &str) -> AppResult<UserDto> {
    let row: UserRow = sqlx::query_as(
        "SELECT id, username, password_hash, full_name, role, active, token_version, created_at
         FROM users WHERE id = ?",
    )
    .bind(user_id)
    .fetch_one(pool)
    .await?;
    let leave = fetch_leave(pool, user_id).await?.unwrap_or_default();
    Ok(user_from_row(&row, leave))
}

async fn fetch_session_row(pool: &SqlitePool, session_id: &str) -> AppResult<WorkSessionRow> {
    sqlx::query_as(
        "SELECT w.id, w.user_id, u.full_name AS user_name, w.work_date, w.start_time, w.end_time,
                w.minutes, w.note, w.created_at
         FROM work_sessions w
         JOIN users u ON u.id = w.user_id
         WHERE w.id = ?",
    )
    .bind(session_id)
    .fetch_one(pool)
    .await
    .map_err(|error| match error {
        sqlx::Error::RowNotFound => AppError::not_found("Work session not found"),
        other => AppError::from(other),
    })
}

async fn fetch_sessions(
    pool: &SqlitePool,
    user_filter: Option<&str>,
    from: Option<&str>,
    to: Option<&str>,
    limit: i64,
) -> AppResult<Vec<WorkSessionDto>> {
    let mut sql = String::from(
        "SELECT w.id, w.user_id, u.full_name AS user_name, w.work_date, w.start_time, w.end_time,
                w.minutes, w.note, w.created_at
         FROM work_sessions w
         JOIN users u ON u.id = w.user_id
         WHERE 1 = 1",
    );
    if user_filter.is_some() {
        sql.push_str(" AND w.user_id = ?");
    }
    if from.is_some() {
        sql.push_str(" AND w.work_date >= ?");
    }
    if to.is_some() {
        sql.push_str(" AND w.work_date <= ?");
    }
    sql.push_str(" ORDER BY w.work_date DESC, w.start_time DESC LIMIT ?");

    let mut query = sqlx::query_as::<_, WorkSessionRow>(&sql);
    if let Some(value) = user_filter {
        query = query.bind(value.to_string());
    }
    if let Some(value) = from {
        query = query.bind(value.to_string());
    }
    if let Some(value) = to {
        query = query.bind(value.to_string());
    }
    let rows = query.bind(limit).fetch_all(pool).await?;
    Ok(rows.iter().map(session_from_row).collect())
}

async fn ensure_user_exists(conn: &mut SqliteConnection, user_id: &str) -> AppResult<()> {
    let exists: bool = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM users WHERE id = ?)")
        .bind(user_id)
        .fetch_one(conn)
        .await?;
    if exists {
        Ok(())
    } else {
        Err(AppError::bad_request("User not found"))
    }
}

async fn init_db(pool: &SqlitePool) -> AppResult<()> {
    sqlx::query(
        "CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            full_name TEXT NOT NULL,
            role TEXT NOT NULL CHECK (role IN ('admin', 'user')),
            active INTEGER NOT NULL DEFAULT 1,
            token_version INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        )",
    )
    .execute(pool)
    .await?;

    sqlx::query(
        "CREATE TABLE IF NOT EXISTS work_sessions (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            work_date TEXT NOT NULL,
            start_time TEXT NOT NULL,
            end_time TEXT NOT NULL,
            minutes INTEGER NOT NULL,
            note TEXT,
            created_by TEXT NOT NULL REFERENCES users(id),
            created_at TEXT NOT NULL
        )",
    )
    .execute(pool)
    .await?;

    sqlx::query("CREATE INDEX IF NOT EXISTS idx_work_sessions_user_date ON work_sessions(user_id, work_date)")
        .execute(pool)
        .await?;

    sqlx::query(
        "CREATE TABLE IF NOT EXISTS leave_accounts (
            user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            balance_days INTEGER NOT NULL DEFAULT 0,
            remainder_minutes INTEGER NOT NULL DEFAULT 0,
            total_earned_days INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL
        )",
    )
    .execute(pool)
    .await?;

    sqlx::query(
        "CREATE TABLE IF NOT EXISTS leave_adjustments (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            days_delta INTEGER NOT NULL,
            reason TEXT NOT NULL,
            created_by TEXT NOT NULL REFERENCES users(id),
            created_at TEXT NOT NULL
        )",
    )
    .execute(pool)
    .await?;
    Ok(())
}

async fn seed_admin(pool: &SqlitePool) -> AppResult<()> {
    let username = env::var("ADMIN_USERNAME").unwrap_or_else(|_| "admin".to_string());
    let password = env::var("ADMIN_PASSWORD")
        .map_err(|_| AppError::internal("ADMIN_PASSWORD must be set"))?;
    let full_name = env::var("ADMIN_FULL_NAME").unwrap_or_else(|_| "Administrator".to_string());

    let existing = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM users WHERE username = ?)")
        .bind(&username)
        .fetch_one(pool)
        .await?;
    if existing {
        return Ok(());
    }

    let username = validate_username(&username)?;
    validate_password(&password)?;
    let full_name = validate_full_name(&full_name)?;
    let password_hash = hash_password(&password)?;
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();
    let mut tx = pool.begin().await?;
    sqlx::query(
        "INSERT INTO users (id, username, password_hash, full_name, role, active, token_version, created_at)
         VALUES (?, ?, ?, ?, 'admin', 1, 0, ?)",
    )
    .bind(&id)
    .bind(&username)
    .bind(&password_hash)
    .bind(&full_name)
    .bind(&now)
    .execute(&mut *tx)
    .await?;
    ensure_leave_account(&mut tx, &id).await?;
    tx.commit().await?;
    Ok(())
}

async fn require_auth(
    State(state): State<AppState>,
    request: Request<Body>,
    next: Next,
) -> AppResult<Response> {
    let header = request
        .headers()
        .get(AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .ok_or_else(|| AppError::unauthorized("Missing Authorization header"))?;
    let token = header
        .strip_prefix("Bearer ")
        .ok_or_else(|| AppError::unauthorized("Invalid Authorization header"))?;

    let mut validation = Validation::new(Algorithm::HS256);
    validation.validate_exp = true;
    let claims = decode::<Claims>(
        token,
        &DecodingKey::from_secret(state.jwt_secret.as_bytes()),
        &validation,
    )
    .map_err(|_| AppError::unauthorized("Invalid or expired token"))?
    .claims;

    let row: Option<UserAuthRow> =
        sqlx::query_as("SELECT id, role, active, token_version FROM users WHERE id = ?")
            .bind(&claims.sub)
            .fetch_optional(&state.db)
            .await?;
    let row = row.ok_or_else(|| AppError::unauthorized("User not found"))?;
    if row.active != 1 || row.token_version != claims.ver {
        return Err(AppError::unauthorized("Session is no longer valid"));
    }

    let mut request = request;
    request.extensions_mut().insert(AuthUser {
        id: row.id,
        role: Role::parse(&row.role)?,
    });
    Ok(next.run(request).await)
}

async fn login(
    State(state): State<AppState>,
    Json(payload): Json<LoginRequest>,
) -> AppResult<Json<LoginResponse>> {
    let username = payload.username.trim();
    if username.is_empty() || payload.password.is_empty() {
        return Err(AppError::bad_request("Username and password are required"));
    }

    let row: Option<UserRow> = sqlx::query_as(
        "SELECT id, username, password_hash, full_name, role, active, token_version, created_at
         FROM users WHERE username = ?",
    )
    .bind(username)
    .fetch_optional(&state.db)
    .await?;
    let row = row.ok_or_else(|| AppError::unauthorized("Invalid username or password"))?;
    if row.active != 1 {
        return Err(AppError::unauthorized("This account is inactive"));
    }
    if !verify_password(&payload.password, &row.password_hash) {
        return Err(AppError::unauthorized("Invalid username or password"));
    }

    let role = Role::parse(&row.role)?;
    let token = create_token(&row.id, role, row.token_version, &state.jwt_secret)?;
    let leave = fetch_leave(&state.db, &row.id).await?.unwrap_or_default();
    Ok(Json(LoginResponse {
        token,
        user: user_from_row(&row, leave),
    }))
}

async fn me(
    State(state): State<AppState>,
    Extension(auth): Extension<AuthUser>,
) -> AppResult<Json<UserDto>> {
    Ok(Json(fetch_user_dto(&state.db, &auth.id).await?))
}

async fn list_users(
    State(state): State<AppState>,
    Extension(auth): Extension<AuthUser>,
) -> AppResult<Json<Vec<UserDto>>> {
    require_admin(&auth)?;
    let rows: Vec<UserListRow> = sqlx::query_as(
        "SELECT u.id, u.username, u.full_name, u.role, u.active, u.created_at,
                l.balance_days, l.remainder_minutes, l.total_earned_days
         FROM users u
         LEFT JOIN leave_accounts l ON l.user_id = u.id
         ORDER BY u.created_at DESC",
    )
    .fetch_all(&state.db)
    .await?;
    let users = rows
        .into_iter()
        .map(|row| UserDto {
            id: row.id,
            username: row.username,
            full_name: row.full_name,
            role: Role::parse(&row.role).unwrap_or(Role::User),
            active: row.active == 1,
            created_at: row.created_at,
            leave: LeaveDto {
                balance_days: row.balance_days.unwrap_or(0),
                remainder_minutes: row.remainder_minutes.unwrap_or(0),
                total_earned_days: row.total_earned_days.unwrap_or(0),
                updated_at: String::new(),
            },
        })
        .collect();
    Ok(Json(users))
}

async fn create_user(
    State(state): State<AppState>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<CreateUserRequest>,
) -> AppResult<(StatusCode, Json<UserDto>)> {
    require_admin(&auth)?;
    let username = validate_username(&payload.username)?;
    validate_password(&payload.password)?;
    let full_name = validate_full_name(&payload.full_name)?;
    let password_hash = hash_password(&payload.password)?;
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();
    let mut tx = state.db.begin().await?;
    let inserted = sqlx::query(
        "INSERT INTO users (id, username, password_hash, full_name, role, active, token_version, created_at)
         VALUES (?, ?, ?, ?, ?, 1, 0, ?)",
    )
    .bind(&id)
    .bind(&username)
    .bind(&password_hash)
    .bind(&full_name)
    .bind(payload.role.as_str())
    .bind(&now)
    .execute(&mut *tx)
    .await;
    match inserted {
        Ok(_) => {}
        Err(sqlx::Error::Database(error)) if error.kind() == ErrorKind::UniqueViolation => {
            return Err(AppError::conflict("Username already exists"));
        }
        Err(error) => return Err(AppError::from(error)),
    }
    ensure_leave_account(&mut tx, &id).await?;
    tx.commit().await?;
    Ok((StatusCode::CREATED, Json(fetch_user_dto(&state.db, &id).await?)))
}

async fn get_user(
    State(state): State<AppState>,
    Extension(auth): Extension<AuthUser>,
    Path(user_id): Path<String>,
) -> AppResult<Json<UserDto>> {
    if auth.id != user_id {
        require_admin(&auth)?;
    }
    Ok(Json(fetch_user_dto(&state.db, &user_id).await?))
}

async fn update_user(
    State(state): State<AppState>,
    Extension(auth): Extension<AuthUser>,
    Path(user_id): Path<String>,
    Json(payload): Json<UpdateUserRequest>,
) -> AppResult<Json<UserDto>> {
    require_admin(&auth)?;
    let mut row: UserRow = sqlx::query_as(
        "SELECT id, username, password_hash, full_name, role, active, token_version, created_at
         FROM users WHERE id = ?",
    )
    .bind(&user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|error| match error {
        sqlx::Error::RowNotFound => AppError::not_found("User not found"),
        other => AppError::from(other),
    })?;

    let full_name = match payload.full_name {
        Some(value) => validate_full_name(&value)?,
        None => row.full_name.clone(),
    };
    let role = payload.role.unwrap_or(Role::parse(&row.role)?);
    let active = payload.active.unwrap_or(row.active == 1);
    if auth.id == user_id && (!active || role != Role::Admin) {
        return Err(AppError::bad_request(
            "You cannot deactivate or demote your own admin account",
        ));
    }

    let active_value = if active { 1 } else { 0 };
    let version_changed = role.as_str() != row.role || active_value != row.active;
    let token_version = if version_changed {
        row.token_version + 1
    } else {
        row.token_version
    };
    sqlx::query("UPDATE users SET full_name = ?, role = ?, active = ?, token_version = ? WHERE id = ?")
        .bind(&full_name)
        .bind(role.as_str())
        .bind(active_value)
        .bind(token_version)
        .bind(&user_id)
        .execute(&state.db)
        .await?;
    row.full_name = full_name;
    row.role = role.as_str().to_string();
    row.active = active_value;
    row.token_version = token_version;
    let leave = fetch_leave(&state.db, &user_id).await?.unwrap_or_default();
    Ok(Json(user_from_row(&row, leave)))
}

async fn change_password(
    State(state): State<AppState>,
    Extension(auth): Extension<AuthUser>,
    Path(user_id): Path<String>,
    Json(payload): Json<PasswordRequest>,
) -> AppResult<Json<serde_json::Value>> {
    if auth.id != user_id && auth.role != Role::Admin {
        return Err(AppError::forbidden("You can only change your own password"));
    }
    validate_password(&payload.new_password)?;
    let row: UserRow = sqlx::query_as(
        "SELECT id, username, password_hash, full_name, role, active, token_version, created_at
         FROM users WHERE id = ?",
    )
    .bind(&user_id)
    .fetch_one(&state.db)
    .await
    .map_err(|error| match error {
        sqlx::Error::RowNotFound => AppError::not_found("User not found"),
        other => AppError::from(other),
    })?;

    if auth.id == user_id {
        let current = payload
            .current_password
            .ok_or_else(|| AppError::bad_request("Current password is required"))?;
        if !verify_password(&current, &row.password_hash) {
            return Err(AppError::unauthorized("Current password is incorrect"));
        }
    }

    let password_hash = hash_password(&payload.new_password)?;
    sqlx::query("UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?")
        .bind(&password_hash)
        .bind(&user_id)
        .execute(&state.db)
        .await?;
    Ok(Json(serde_json::json!({ "message": "Password updated. Please sign in again." })))
}

async fn adjust_leave(
    State(state): State<AppState>,
    Extension(auth): Extension<AuthUser>,
    Path(user_id): Path<String>,
    Json(payload): Json<AdjustmentRequest>,
) -> AppResult<Json<LeaveDto>> {
    require_admin(&auth)?;
    if payload.days == 0 {
        return Err(AppError::bad_request("Days must not be zero"));
    }
    let reason = payload.reason.trim();
    if reason.is_empty() || reason.len() > 300 {
        return Err(AppError::bad_request("Reason must be between 1 and 300 characters"));
    }
    let minutes = payload
        .days
        .checked_mul(MINUTES_PER_DAY)
        .ok_or_else(|| AppError::bad_request("Days value is too large"))?;
    let now = Utc::now().to_rfc3339();
    let mut tx = state.db.begin().await?;
    ensure_user_exists(&mut tx, &user_id).await?;
    sqlx::query(
        "INSERT INTO leave_adjustments (id, user_id, days_delta, reason, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?)",
    )
    .bind(Uuid::new_v4().to_string())
    .bind(&user_id)
    .bind(payload.days)
    .bind(reason)
    .bind(&auth.id)
    .bind(&now)
    .execute(&mut *tx)
    .await?;
    let leave = apply_leave_delta(&mut tx, &user_id, minutes, false).await?;
    tx.commit().await?;
    Ok(Json(leave))
}

async fn list_work_sessions(
    State(state): State<AppState>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<SessionQuery>,
) -> AppResult<Json<Vec<WorkSessionDto>>> {
    let user_filter = if auth.role == Role::Admin {
        query.user_id.as_deref()
    } else {
        Some(auth.id.as_str())
    };
    let from = match query.from.as_deref() {
        Some(value) => Some(validate_date(value)?),
        None => None,
    };
    let to = match query.to.as_deref() {
        Some(value) => Some(validate_date(value)?),
        None => None,
    };
    Ok(Json(fetch_sessions(&state.db, user_filter, from.as_deref(), to.as_deref(), 1000).await?))
}

async fn create_work_session(
    State(state): State<AppState>,
    Extension(auth): Extension<AuthUser>,
    Json(payload): Json<WorkSessionRequest>,
) -> AppResult<(StatusCode, Json<WorkSessionDto>)> {
    let target_user = match payload.user_id.as_deref() {
        Some(id) if auth.role == Role::Admin => id.to_string(),
        Some(id) if id != auth.id => return Err(AppError::forbidden("Cannot add hours for another user")),
        _ => auth.id.clone(),
    };
    let work_date = validate_date(&payload.work_date)?;
    let start_time = validate_time(&payload.start_time)?;
    let end_time = validate_time(&payload.end_time)?;
    let minutes = compute_minutes(&start_time, &end_time)?;
    let note = payload
        .note
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty());
    let id = Uuid::new_v4().to_string();
    let now = Utc::now().to_rfc3339();
    let mut tx = state.db.begin().await?;
    ensure_user_exists(&mut tx, &target_user).await?;
    sqlx::query(
        "INSERT INTO work_sessions (id, user_id, work_date, start_time, end_time, minutes, note, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(&id)
    .bind(&target_user)
    .bind(&work_date)
    .bind(&start_time)
    .bind(&end_time)
    .bind(minutes)
    .bind(&note)
    .bind(&auth.id)
    .bind(&now)
    .execute(&mut *tx)
    .await?;
    apply_leave_delta(&mut tx, &target_user, minutes, true).await?;
    tx.commit().await?;
    let session = fetch_session_row(&state.db, &id).await?;
    Ok((StatusCode::CREATED, Json(session_from_row(&session))))
}

async fn update_work_session(
    State(state): State<AppState>,
    Extension(auth): Extension<AuthUser>,
    Path(session_id): Path<String>,
    Json(payload): Json<WorkSessionRequest>,
) -> AppResult<Json<WorkSessionDto>> {
    let existing = fetch_session_row(&state.db, &session_id).await?;
    if auth.role != Role::Admin && existing.user_id != auth.id {
        return Err(AppError::forbidden("Cannot edit another user's work session"));
    }
    let target_user = match payload.user_id.as_deref() {
        Some(id) if auth.role == Role::Admin => id.to_string(),
        _ => existing.user_id.clone(),
    };
    let work_date = validate_date(&payload.work_date)?;
    let start_time = validate_time(&payload.start_time)?;
    let end_time = validate_time(&payload.end_time)?;
    let minutes = compute_minutes(&start_time, &end_time)?;
    let note = payload
        .note
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty());
    let mut tx = state.db.begin().await?;
    ensure_user_exists(&mut tx, &target_user).await?;
    if target_user != existing.user_id {
        apply_leave_delta(&mut tx, &existing.user_id, -existing.minutes, true).await?;
        apply_leave_delta(&mut tx, &target_user, minutes, true).await?;
    } else {
        apply_leave_delta(&mut tx, &target_user, minutes - existing.minutes, true).await?;
    }
    sqlx::query(
        "UPDATE work_sessions SET user_id = ?, work_date = ?, start_time = ?, end_time = ?, minutes = ?, note = ?
         WHERE id = ?",
    )
    .bind(&target_user)
    .bind(&work_date)
    .bind(&start_time)
    .bind(&end_time)
    .bind(minutes)
    .bind(&note)
    .bind(&session_id)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    let session = fetch_session_row(&state.db, &session_id).await?;
    Ok(Json(session_from_row(&session)))
}

async fn delete_work_session(
    State(state): State<AppState>,
    Extension(auth): Extension<AuthUser>,
    Path(session_id): Path<String>,
) -> AppResult<StatusCode> {
    let existing = fetch_session_row(&state.db, &session_id).await?;
    if auth.role != Role::Admin && existing.user_id != auth.id {
        return Err(AppError::forbidden("Cannot delete another user's work session"));
    }
    let mut tx = state.db.begin().await?;
    apply_leave_delta(&mut tx, &existing.user_id, -existing.minutes, true).await?;
    sqlx::query("DELETE FROM work_sessions WHERE id = ?")
        .bind(&session_id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn dashboard(
    State(state): State<AppState>,
    Extension(auth): Extension<AuthUser>,
    Query(query): Query<DashboardQuery>,
) -> AppResult<Json<DashboardDto>> {
    let target_user = if auth.role == Role::Admin {
        query.user_id.unwrap_or_else(|| auth.id.clone())
    } else {
        auth.id.clone()
    };
    let leave = fetch_leave(&state.db, &target_user).await?.unwrap_or_default();
    let total: SumRow = sqlx::query_as(
        "SELECT COALESCE(SUM(minutes), 0) AS total FROM work_sessions WHERE user_id = ?",
    )
    .bind(&target_user)
    .fetch_one(&state.db)
    .await?;
    let this_month: SumRow = sqlx::query_as(
        "SELECT COALESCE(SUM(minutes), 0) AS total FROM work_sessions
         WHERE user_id = ? AND strftime('%Y-%m', work_date) = strftime('%Y-%m', 'now')",
    )
    .bind(&target_user)
    .fetch_one(&state.db)
    .await?;
    let count: SumRow =
        sqlx::query_as("SELECT COUNT(*) AS total FROM work_sessions WHERE user_id = ?")
            .bind(&target_user)
            .fetch_one(&state.db)
            .await?;
    let recent = fetch_sessions(&state.db, Some(&target_user), None, None, 5).await?;
    Ok(Json(DashboardDto {
        leave,
        this_month_minutes: this_month.total,
        total_minutes: total.total,
        sessions_count: count.total,
        recent_sessions: recent,
    }))
}

fn build_router(state: AppState) -> Router {
    let protected = Router::new()
        .route("/auth/me", get(me))
        .route("/users", get(list_users).post(create_user))
        .route("/users/:id", get(get_user).patch(update_user))
        .route("/users/:id/password", post(change_password))
        .route("/users/:id/leave-adjustment", post(adjust_leave))
        .route("/work-sessions", get(list_work_sessions).post(create_work_session))
        .route(
            "/work-sessions/:id",
            patch(update_work_session).delete(delete_work_session),
        )
        .route("/dashboard", get(dashboard))
        .layer(from_fn_with_state(state.clone(), require_auth))
        .with_state(state.clone());

    let public = Router::new()
        .route("/auth/login", post(login))
        .with_state(state.clone());

    let api = Router::new().merge(public).merge(protected);
    let app = Router::new().nest("/api", api);

    let static_dir = env::var("STATIC_DIR").unwrap_or_else(|_| "../frontend/dist".to_string());
    let app = if std::path::Path::new(&static_dir).join("index.html").exists() {
        app.fallback_service(
            ServeDir::new(&static_dir).fallback(ServeFile::new(
                std::path::Path::new(&static_dir).join("index.html"),
            )),
        )
    } else {
        app
    };

    app.layer(
        CorsLayer::new()
            .allow_origin(Any)
            .allow_methods(Any)
            .allow_headers(Any),
    )
}

#[tokio::main]
async fn main() -> AppResult<()> {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt::init();

    let database_url = env::var("DATABASE_URL")
        .unwrap_or_else(|_| "sqlite://./hours_trucker.db".to_string());
    let jwt_secret = env::var("JWT_SECRET")
        .expect("JWT_SECRET must be set; copy backend/.env.example to backend/.env");
    let port = env::var("PORT").unwrap_or_else(|_| "8080".to_string());

    let options = SqliteConnectOptions::from_str(&database_url)?
        .foreign_keys(true)
        .create_if_missing(true);
    let pool = SqlitePoolOptions::new()
        .max_connections(5)
        .connect_with(options)
        .await?;
    init_db(&pool).await?;
    seed_admin(&pool).await?;

    let listener = tokio::net::TcpListener::bind(&format!("0.0.0.0:{port}")).await?;
    println!("API listening on http://localhost:{port}");
    axum::serve(listener, build_router(AppState { db: pool, jwt_secret })).await?;
    Ok(())
}

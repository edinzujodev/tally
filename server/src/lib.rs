//! Tally's local server: serves the built app and stores its data in SQLite.
//!
//! The data is replaced as a whole on every save and protected by a revision number, so two open
//! tabs can never silently overwrite each other. Once a day, the first save keeps a copy of the
//! database in the `backups` folder next to it.

use axum::{
    body::Bytes,
    extract::{DefaultBodyLimit, State},
    http::{header, HeaderMap, Method, StatusCode},
    response::{IntoResponse, Response},
    routing::any,
    Router,
};
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde_json::Value;
use std::{
    collections::HashSet,
    env, fs,
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
    time::Duration,
};
use tower_http::services::{ServeDir, ServeFile};

/// (key in the app's data, table that stores it)
const LISTS: [(&str, &str); 3] = [
    ("clients", "clients"),
    ("invoices", "invoices"),
    ("expenses", "expenses"),
];
/// Lists that older versions of the app never sent.
const OPTIONAL_LISTS: [&str; 1] = ["expenses"];
const SETTINGS: [&str; 1] = ["profile"];
const MAX_BODY: usize = 100 * 1024 * 1024;
const KEEP_BACKUPS: usize = 14;

pub struct AppState {
    db: Mutex<Connection>,
    backups: PathBuf,
}

type Shared = Arc<AppState>;

/// Where the app and its data live. A folder that holds a built `dist` next to the program (the
/// downloaded release) is used as is; otherwise paths are relative to the current folder.
pub fn base_dir() -> PathBuf {
    if let Some(dir) = env::current_exe()
        .ok()
        .and_then(|exe| exe.parent().map(Path::to_path_buf))
    {
        if dir.join("dist").join("index.html").exists() {
            return dir;
        }
    }
    PathBuf::from(".")
}

pub fn open_database(path: &Path) -> rusqlite::Result<Connection> {
    if let Some(dir) = path.parent() {
        let _ = fs::create_dir_all(dir);
    }
    let conn = Connection::open(path)?;
    conn.busy_timeout(Duration::from_secs(5))?;
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
    )?;
    for (_, table) in LISTS {
        conn.execute_batch(&format!(
            "CREATE TABLE IF NOT EXISTS {table} (id TEXT PRIMARY KEY, position INTEGER NOT NULL, data TEXT NOT NULL)"
        ))?;
    }
    Ok(conn)
}

pub fn new_state(conn: Connection, backups: PathBuf) -> Shared {
    Arc::new(AppState {
        db: Mutex::new(conn),
        backups,
    })
}

fn setting(conn: &Connection, key: &str) -> rusqlite::Result<Option<String>> {
    conn.query_row("SELECT value FROM settings WHERE key = ?1", [key], |r| {
        r.get(0)
    })
    .optional()
}

fn revision(conn: &Connection) -> rusqlite::Result<i64> {
    Ok(setting(conn, "revision")?
        .and_then(|v| v.parse().ok())
        .unwrap_or(0))
}

/// The stored data as JSON text. Stored items are passed through untouched.
fn read_state(conn: &Connection) -> rusqlite::Result<String> {
    let revision = revision(conn)?;
    if revision == 0 {
        return Ok(r#"{"revision":0,"data":null}"#.to_string());
    }
    let mut parts: Vec<String> = Vec::new();
    for key in SETTINGS {
        let raw = setting(conn, key)?.unwrap_or_else(|| "null".to_string());
        parts.push(format!("\"{key}\":{raw}"));
    }
    for (key, table) in LISTS {
        let mut stmt = conn.prepare(&format!("SELECT data FROM {table} ORDER BY position"))?;
        let items = stmt
            .query_map([], |r| r.get::<_, String>(0))?
            .collect::<rusqlite::Result<Vec<_>>>()?;
        parts.push(format!("\"{key}\":[{}]", items.join(",")));
    }
    Ok(format!(
        "{{\"revision\":{revision},\"data\":{{{}}}}}",
        parts.join(",")
    ))
}

enum Saved {
    Ok(i64),
    Stale,
}

/// Replaces the stored data in one transaction, so a failed save leaves the previous data intact.
fn write_state(conn: &mut Connection, expected: i64, data: &Value) -> rusqlite::Result<Saved> {
    let tx = conn.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let current = revision(&tx)?;
    if current != expected {
        return Ok(Saved::Stale);
    }
    for key in SETTINGS {
        let value = data.get(key).unwrap_or(&Value::Null).to_string();
        tx.execute(
            "INSERT OR REPLACE INTO settings (key, value) VALUES (?1, ?2)",
            params![key, value],
        )?;
    }
    for (key, table) in LISTS {
        tx.execute(&format!("DELETE FROM {table}"), [])?;
        let mut insert = tx.prepare(&format!(
            "INSERT INTO {table} (id, position, data) VALUES (?1, ?2, ?3)"
        ))?;
        for (i, item) in data[key].as_array().into_iter().flatten().enumerate() {
            insert.execute(params![
                item_id(item).unwrap_or_default(),
                i as i64,
                item.to_string()
            ])?;
        }
    }
    let next = current + 1;
    tx.execute(
        "INSERT OR REPLACE INTO settings (key, value) VALUES ('revision', ?1)",
        [next.to_string()],
    )?;
    tx.commit()?;
    Ok(Saved::Ok(next))
}

/// Keeps one copy of the database per day, taken before that day's first change.
/// Returns the new backup file, or `None` when there is nothing to back up or today's copy exists.
pub fn backup_if_needed(conn: &Connection, dir: &Path) -> rusqlite::Result<Option<PathBuf>> {
    if revision(conn)? == 0 {
        return Ok(None);
    }
    let day: String =
        conn.query_row("SELECT strftime('%Y-%m-%d', 'now', 'localtime')", [], |r| {
            r.get(0)
        })?;
    let file = dir.join(format!("tally-{day}.db"));
    if file.exists() {
        return Ok(None);
    }
    let _ = fs::create_dir_all(dir);
    conn.execute("VACUUM INTO ?1", [file.to_string_lossy().as_ref()])?;
    prune_backups(dir, KEEP_BACKUPS);
    Ok(Some(file))
}

/// Deletes the oldest `tally-YYYY-MM-DD.db` files so that only `keep` remain.
pub fn prune_backups(dir: &Path, keep: usize) {
    let mut files: Vec<PathBuf> = fs::read_dir(dir)
        .into_iter()
        .flatten()
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| {
            path.file_name()
                .and_then(|n| n.to_str())
                .is_some_and(|n| n.starts_with("tally-") && n.ends_with(".db"))
        })
        .collect();
    files.sort(); // dates sort in time order
    while files.len() > keep {
        let _ = fs::remove_file(files.remove(0));
    }
}

fn item_id(item: &Value) -> Option<String> {
    match item.get("id")? {
        Value::String(s) => Some(s.clone()),
        Value::Number(n) => Some(n.to_string()),
        _ => None,
    }
}

/// Checks the shape of a save before anything is written.
fn validate(data: &Value) -> Result<(), &'static str> {
    if !data.get("profile").is_some_and(Value::is_object) {
        return Err("Invalid data");
    }
    for (key, _) in LISTS {
        if OPTIONAL_LISTS.contains(&key) && data.get(key).is_none_or(Value::is_null) {
            continue;
        }
        let items = data
            .get(key)
            .and_then(Value::as_array)
            .ok_or("Invalid data")?;
        let mut seen = HashSet::new();
        for item in items {
            let id = item_id(item).ok_or("Every item needs an id")?;
            if !seen.insert(id) {
                return Err("Duplicate ids");
            }
        }
    }
    Ok(())
}

/// Only pages served from this computer may read or change the data.
fn is_local(headers: &HeaderMap) -> bool {
    let Some(host) = headers.get(header::HOST).and_then(|v| v.to_str().ok()) else {
        return false;
    };
    let name = match host.rsplit_once(':') {
        Some((name, port)) if !port.is_empty() && port.bytes().all(|b| b.is_ascii_digit()) => name,
        _ => host,
    };
    if !matches!(name, "localhost" | "127.0.0.1" | "[::1]") {
        return false;
    }
    match headers.get(header::ORIGIN).and_then(|v| v.to_str().ok()) {
        None => true,
        Some(origin) => origin == format!("http://{host}"),
    }
}

fn json(status: StatusCode, body: impl Into<String>) -> Response {
    (
        status,
        [
            (header::CONTENT_TYPE, "application/json"),
            (header::CACHE_CONTROL, "no-store"),
        ],
        body.into(),
    )
        .into_response()
}

fn error(status: StatusCode, message: &str) -> Response {
    json(status, serde_json::json!({ "error": message }).to_string())
}

/// Runs database work off the async threads.
async fn with_db<T: Send + 'static>(
    shared: Shared,
    work: impl FnOnce(&mut Connection, &Path) -> rusqlite::Result<T> + Send + 'static,
) -> Result<T, String> {
    tokio::task::spawn_blocking(move || {
        let mut conn = shared
            .db
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        work(&mut conn, &shared.backups).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

async fn state(
    State(shared): State<Shared>,
    method: Method,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    if !is_local(&headers) {
        return error(StatusCode::FORBIDDEN, "Forbidden");
    }
    match method {
        Method::GET => match with_db(shared, |conn, _| read_state(conn)).await {
            Ok(text) => json(StatusCode::OK, text),
            Err(e) => server_error(e),
        },
        Method::PUT => save(shared, &headers, &body).await,
        _ => error(StatusCode::METHOD_NOT_ALLOWED, "Method not allowed"),
    }
}

async fn save(shared: Shared, headers: &HeaderMap, body: &[u8]) -> Response {
    let is_json = headers
        .get(header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .is_some_and(|v| v.starts_with("application/json"));
    if !is_json {
        return error(StatusCode::UNSUPPORTED_MEDIA_TYPE, "JSON only");
    }
    let Ok(request) = serde_json::from_slice::<Value>(body) else {
        return error(StatusCode::BAD_REQUEST, "Invalid JSON");
    };
    let Some(expected) = request.get("revision").and_then(Value::as_i64) else {
        return error(StatusCode::BAD_REQUEST, "Missing revision");
    };
    let data = request.get("data").cloned().unwrap_or(Value::Null);
    if let Err(message) = validate(&data) {
        return error(StatusCode::BAD_REQUEST, message);
    }
    let saved = with_db(shared, move |conn, backups| {
        if revision(conn)? == expected {
            // A failed backup must never block saving an invoice.
            if let Err(e) = backup_if_needed(conn, backups) {
                eprintln!("[tally] backup failed: {e}");
            }
        }
        write_state(conn, expected, &data)
    })
    .await;
    match saved {
        Ok(Saved::Ok(revision)) => json(StatusCode::OK, format!("{{\"revision\":{revision}}}")),
        Ok(Saved::Stale) => error(StatusCode::CONFLICT, "Data changed elsewhere"),
        Err(e) => server_error(e),
    }
}

fn server_error(message: String) -> Response {
    eprintln!("[tally] database error: {message}");
    error(StatusCode::INTERNAL_SERVER_ERROR, &message)
}

async fn unknown_api() -> Response {
    error(StatusCode::NOT_FOUND, "Not found")
}

/// The whole server: the data API, and the built app for every other path.
pub fn router(shared: Shared, dist: &Path) -> Router {
    Router::new()
        .route("/api/state", any(state))
        .route("/api/{*rest}", any(unknown_api))
        .fallback_service(ServeDir::new(dist).fallback(ServeFile::new(dist.join("index.html"))))
        .layer(DefaultBodyLimit::max(MAX_BODY))
        .with_state(shared)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = env::temp_dir().join(format!("tally-unit-{}-{name}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn prune_keeps_the_newest_backups_and_ignores_other_files() {
        let dir = temp_dir("prune");
        for day in ["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-04"] {
            fs::write(dir.join(format!("tally-{day}.db")), "x").unwrap();
        }
        fs::write(dir.join("notes.txt"), "keep me").unwrap();
        prune_backups(&dir, 2);
        let mut left: Vec<_> = fs::read_dir(&dir)
            .unwrap()
            .flatten()
            .map(|e| e.file_name().into_string().unwrap())
            .collect();
        left.sort();
        assert_eq!(
            left,
            ["notes.txt", "tally-2026-01-03.db", "tally-2026-01-04.db"]
        );
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn local_check_accepts_only_this_computer() {
        let headers = |host: &str, origin: Option<&str>| {
            let mut h = HeaderMap::new();
            h.insert(header::HOST, host.parse().unwrap());
            if let Some(o) = origin {
                h.insert(header::ORIGIN, o.parse().unwrap());
            }
            h
        };
        assert!(is_local(&headers("localhost:5180", None)));
        assert!(is_local(&headers(
            "127.0.0.1:5173",
            Some("http://127.0.0.1:5173")
        )));
        assert!(!is_local(&headers(
            "localhost:5180",
            Some("http://evil.example")
        )));
        assert!(!is_local(&headers("evil.example", None)));
        assert!(!is_local(&headers("localhost.evil.example:5180", None)));
        assert!(!is_local(&HeaderMap::new()));
    }
}

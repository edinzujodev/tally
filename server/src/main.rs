//! Tally's local server: serves the built app and stores its data in SQLite.
//!
//! Settings (all optional):
//!   PORT        port to listen on, default 5180 (loopback only, never the network)
//!   TALLY_DB    database file, default data/tally.db
//!   TALLY_DIST  folder with the built app, default dist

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
    env,
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
    time::Duration,
};
use tower_http::services::{ServeDir, ServeFile};

/// (key in the app's data, table that stores it)
const LISTS: [(&str, &str); 3] = [
    ("clients", "clients"),
    ("invoices", "invoices"),
    ("timeEntries", "time_entries"),
];
const SETTINGS: [&str; 3] = ["profile", "runningTimer", "nextInvoiceNumber"];
const MAX_BODY: usize = 100 * 1024 * 1024;

type Db = Arc<Mutex<Connection>>;

fn open_database(path: &Path) -> rusqlite::Result<Connection> {
    if let Some(dir) = path.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    let conn = Connection::open(path)?;
    conn.busy_timeout(Duration::from_secs(5))?;
    conn.execute_batch("CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)")?;
    for (_, table) in LISTS {
        conn.execute_batch(&format!(
            "CREATE TABLE IF NOT EXISTS {table} (id TEXT PRIMARY KEY, position INTEGER NOT NULL, data TEXT NOT NULL)"
        ))?;
    }
    Ok(conn)
}

fn setting(conn: &Connection, key: &str) -> rusqlite::Result<Option<String>> {
    conn.query_row("SELECT value FROM settings WHERE key = ?1", [key], |r| r.get(0))
        .optional()
}

fn revision(conn: &Connection) -> rusqlite::Result<i64> {
    Ok(setting(conn, "revision")?.and_then(|v| v.parse().ok()).unwrap_or(0))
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
    Ok(format!("{{\"revision\":{revision},\"data\":{{{}}}}}", parts.join(",")))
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
        tx.execute("INSERT OR REPLACE INTO settings (key, value) VALUES (?1, ?2)", params![key, value])?;
    }
    for (key, table) in LISTS {
        tx.execute(&format!("DELETE FROM {table}"), [])?;
        let mut insert = tx.prepare(&format!("INSERT INTO {table} (id, position, data) VALUES (?1, ?2, ?3)"))?;
        for (i, item) in data[key].as_array().into_iter().flatten().enumerate() {
            insert.execute(params![item_id(item).unwrap_or_default(), i as i64, item.to_string()])?;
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
        let items = data.get(key).and_then(Value::as_array).ok_or("Invalid data")?;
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
    db: Db,
    work: impl FnOnce(&mut Connection) -> rusqlite::Result<T> + Send + 'static,
) -> Result<T, String> {
    tokio::task::spawn_blocking(move || {
        let mut conn = db.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
        work(&mut conn).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

async fn state(State(db): State<Db>, method: Method, headers: HeaderMap, body: Bytes) -> Response {
    if !is_local(&headers) {
        return error(StatusCode::FORBIDDEN, "Forbidden");
    }
    match method {
        Method::GET => match with_db(db, |conn| read_state(conn)).await {
            Ok(text) => json(StatusCode::OK, text),
            Err(e) => server_error(e),
        },
        Method::PUT => save(db, &headers, &body).await,
        _ => error(StatusCode::METHOD_NOT_ALLOWED, "Method not allowed"),
    }
}

async fn save(db: Db, headers: &HeaderMap, body: &[u8]) -> Response {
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
    match with_db(db, move |conn| write_state(conn, expected, &data)).await {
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

#[tokio::main]
async fn main() {
    let db_path = env::var("TALLY_DB").map(PathBuf::from).unwrap_or_else(|_| PathBuf::from("data/tally.db"));
    let dist = env::var("TALLY_DIST").map(PathBuf::from).unwrap_or_else(|_| PathBuf::from("dist"));
    let port: u16 = env::var("PORT").ok().and_then(|p| p.parse().ok()).unwrap_or(5180);

    let conn = open_database(&db_path).unwrap_or_else(|e| {
        eprintln!("Could not open the database {}: {e}", db_path.display());
        std::process::exit(1);
    });
    if !dist.join("index.html").exists() {
        eprintln!("Note: {} has no built app. Run \"npm run build\" first (or use \"npm run dev\" while developing).", dist.display());
    }

    let app = Router::new()
        .route("/api/state", any(state))
        .route("/api/{*rest}", any(unknown_api))
        .fallback_service(ServeDir::new(&dist).fallback(ServeFile::new(dist.join("index.html"))))
        .layer(DefaultBodyLimit::max(MAX_BODY))
        .with_state(Arc::new(Mutex::new(conn)));

    // 127.0.0.1 only: nothing else on the network can reach your invoices.
    let listener = tokio::net::TcpListener::bind(("127.0.0.1", port)).await.unwrap_or_else(|e| {
        eprintln!("Could not listen on port {port}: {e}. Is Tally already running?");
        std::process::exit(1);
    });
    let shown = std::fs::canonicalize(&db_path).unwrap_or(db_path);
    println!("Tally is running at http://localhost:{port}");
    println!("Data is saved in {}", shown.display());
    axum::serve(listener, app).await.unwrap();
}

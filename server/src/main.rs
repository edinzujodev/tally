//! Runs Tally's local server.
//!
//! Settings (all optional):
//!   PORT           port to listen on, default 5180 (this computer only, never the network)
//!   TALLY_DB       database file, default data/tally.db
//!   TALLY_DIST     folder with the built app, default dist
//!   TALLY_NO_OPEN  set to anything to keep the browser from opening on start

use std::{env, path::PathBuf, process::Command};
use tally_server::{base_dir, new_state, open_database, router};

fn open_browser(url: &str) {
    let result = if cfg!(target_os = "windows") {
        Command::new("cmd").args(["/C", "start", "", url]).spawn()
    } else if cfg!(target_os = "macos") {
        Command::new("open").arg(url).spawn()
    } else {
        Command::new("xdg-open").arg(url).spawn()
    };
    if result.is_err() {
        println!("Open {url} in your browser.");
    }
}

#[tokio::main]
async fn main() {
    let base = base_dir();
    let db_path = env::var("TALLY_DB")
        .map(PathBuf::from)
        .unwrap_or_else(|_| base.join("data").join("tally.db"));
    let dist = env::var("TALLY_DIST")
        .map(PathBuf::from)
        .unwrap_or_else(|_| base.join("dist"));
    let port: u16 = env::var("PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(5180);

    let conn = open_database(&db_path).unwrap_or_else(|e| {
        eprintln!("Could not open the database {}: {e}", db_path.display());
        std::process::exit(1);
    });
    if !dist.join("index.html").exists() {
        eprintln!(
            "Note: {} has no built app. Run \"npm run build\" first (or use \"npm run dev\" while developing).",
            dist.display()
        );
    }

    let backups = db_path
        .parent()
        .map_or_else(|| PathBuf::from("backups"), |dir| dir.join("backups"));
    let app = router(new_state(conn, backups), &dist);

    // 127.0.0.1 only: nothing else on the network can reach your invoices.
    let listener = tokio::net::TcpListener::bind(("127.0.0.1", port))
        .await
        .unwrap_or_else(|e| {
            eprintln!("Could not listen on port {port}: {e}. Is Tally already running?");
            std::process::exit(1);
        });
    let url = format!("http://localhost:{port}");
    let shown = std::fs::canonicalize(&db_path).unwrap_or(db_path);
    println!("Tally is running at {url}");
    println!("Data is saved in {}", shown.display());
    println!("Close this window (or press Ctrl+C) to stop it.");
    if env::var_os("TALLY_NO_OPEN").is_none() {
        open_browser(&url);
    }
    axum::serve(listener, app).await.unwrap();
}

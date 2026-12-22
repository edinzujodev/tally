//! Tests the whole HTTP server against a temporary database. Nothing here touches real data.

use axum::{
    body::{to_bytes, Body},
    http::{Request, StatusCode},
    Router,
};
use std::{env, fs, path::PathBuf};
use tally_server::{new_state, open_database, router};
use tower::ServiceExt;

struct Fixture {
    app: Router,
    dir: PathBuf,
}

impl Fixture {
    fn new(name: &str) -> Self {
        let dir = env::temp_dir().join(format!("tally-api-{}-{name}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(dir.join("dist")).unwrap();
        fs::write(
            dir.join("dist").join("index.html"),
            "<div id=\"root\"></div>",
        )
        .unwrap();
        let conn = open_database(&dir.join("tally.db")).unwrap();
        let app = router(new_state(conn, dir.join("backups")), &dir.join("dist"));
        Fixture { app, dir }
    }

    async fn send(&self, request: Request<Body>) -> (StatusCode, String) {
        let response = self.app.clone().oneshot(request).await.unwrap();
        let status = response.status();
        let body = to_bytes(response.into_body(), usize::MAX).await.unwrap();
        (status, String::from_utf8(body.to_vec()).unwrap())
    }

    async fn get(&self, uri: &str) -> (StatusCode, String) {
        self.send(
            Request::get(uri)
                .header("host", "localhost:5180")
                .body(Body::empty())
                .unwrap(),
        )
        .await
    }

    async fn put(&self, body: &str) -> (StatusCode, String) {
        self.put_with(body, "localhost:5180", None, "application/json")
            .await
    }

    async fn put_with(
        &self,
        body: &str,
        host: &str,
        origin: Option<&str>,
        content_type: &str,
    ) -> (StatusCode, String) {
        let mut request = Request::put("/api/state")
            .header("host", host)
            .header("content-type", content_type);
        if let Some(origin) = origin {
            request = request.header("origin", origin);
        }
        self.send(request.body(Body::from(body.to_string())).unwrap())
            .await
    }

    fn backups(&self) -> usize {
        fs::read_dir(self.dir.join("backups"))
            .map(|d| d.count())
            .unwrap_or(0)
    }
}

impl Drop for Fixture {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.dir);
    }
}

fn save(revision: i64, name: &str, clients: &str) -> String {
    format!(
        r#"{{"revision":{revision},"data":{{"profile":{{"name":"{name}"}},"clients":{clients},"invoices":[{{"id":"i1","note":"čćž đš 你好"}}]}}}}"#
    )
}

#[tokio::test]
async fn starts_empty() {
    let f = Fixture::new("empty");
    let (status, body) = f.get("/api/state").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body, r#"{"revision":0,"data":null}"#);
}

#[tokio::test]
async fn saves_and_reads_back_exactly_including_accents_and_order() {
    let f = Fixture::new("roundtrip");
    let (status, body) = f.put(&save(0, "Test", r#"[{"id":"b"},{"id":"a"}]"#)).await;
    assert_eq!(
        (status, body.as_str()),
        (StatusCode::OK, r#"{"revision":1}"#)
    );
    let (_, body) = f.get("/api/state").await;
    let read: serde_json::Value = serde_json::from_str(&body).unwrap();
    assert_eq!(read["revision"], 1);
    assert_eq!(read["data"]["profile"]["name"], "Test");
    assert_eq!(read["data"]["clients"][0]["id"], "b");
    assert_eq!(read["data"]["clients"][1]["id"], "a");
    assert_eq!(read["data"]["invoices"][0]["note"], "čćž đš 你好");
}

#[tokio::test]
async fn keeps_expenses_and_accepts_saves_without_them() {
    let f = Fixture::new("expenses");
    let body = r#"{"revision":0,"data":{"profile":{},"clients":[],"invoices":[],"expenses":[{"id":"e2","amount":5},{"id":"e1","amount":7}]}}"#;
    assert_eq!(f.put(body).await.0, StatusCode::OK);
    let (_, read) = f.get("/api/state").await;
    let read: serde_json::Value = serde_json::from_str(&read).unwrap();
    assert_eq!(read["data"]["expenses"][0]["id"], "e2");
    assert_eq!(read["data"]["expenses"][1]["amount"], 7);

    // Saves from before expenses existed still work.
    assert_eq!(f.put(&save(1, "Old app", "[]")).await.0, StatusCode::OK);
    let (_, read) = f.get("/api/state").await;
    let read: serde_json::Value = serde_json::from_str(&read).unwrap();
    assert_eq!(read["data"]["expenses"], serde_json::json!([]));
}

#[tokio::test]
async fn refuses_a_save_made_from_an_out_of_date_page() {
    let f = Fixture::new("stale");
    assert_eq!(f.put(&save(0, "First", "[]")).await.0, StatusCode::OK);
    assert_eq!(
        f.put(&save(0, "Other tab", "[]")).await.0,
        StatusCode::CONFLICT
    );
    let (_, body) = f.get("/api/state").await;
    assert!(body.contains("First") && !body.contains("Other tab"));
}

#[tokio::test]
async fn rejects_bad_saves_and_keeps_the_stored_data() {
    let f = Fixture::new("invalid");
    assert_eq!(
        f.put(&save(0, "Keep me", r#"[{"id":"a"}]"#)).await.0,
        StatusCode::OK
    );

    let cases = [
        ("not json", StatusCode::BAD_REQUEST),
        (r#"{"data":{}}"#, StatusCode::BAD_REQUEST),
        (
            r#"{"revision":1,"data":{"profile":{}}}"#,
            StatusCode::BAD_REQUEST,
        ),
        (
            &save(1, "Dup", r#"[{"id":"x"},{"id":"x"}]"#),
            StatusCode::BAD_REQUEST,
        ),
        (
            &save(1, "No id", r#"[{"name":"no id"}]"#),
            StatusCode::BAD_REQUEST,
        ),
    ];
    for (body, expected) in cases {
        assert_eq!(f.put(body).await.0, expected, "body: {body}");
    }
    let (_, body) = f.get("/api/state").await;
    assert!(body.contains("Keep me") && body.contains(r#""id":"a""#));
    assert!(body.starts_with(r#"{"revision":1,"#));
}

#[tokio::test]
async fn only_this_computer_may_use_the_api() {
    let f = Fixture::new("local");
    let ok = save(0, "x", "[]");
    assert_eq!(
        f.put_with(
            &ok,
            "localhost:5173",
            Some("http://localhost:5173"),
            "application/json"
        )
        .await
        .0,
        StatusCode::OK
    );
    let ok = save(1, "x", "[]");
    assert_eq!(
        f.put_with(
            &ok,
            "localhost:5180",
            Some("http://evil.example"),
            "application/json"
        )
        .await
        .0,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        f.put_with(&ok, "evil.example", None, "application/json")
            .await
            .0,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        f.put_with(&ok, "localhost:5180", None, "text/plain")
            .await
            .0,
        StatusCode::UNSUPPORTED_MEDIA_TYPE
    );
    let request = Request::get("/api/state")
        .header("host", "evil.example")
        .body(Body::empty())
        .unwrap();
    assert_eq!(f.send(request).await.0, StatusCode::FORBIDDEN);
}

#[tokio::test]
async fn unsupported_methods_and_unknown_api_paths() {
    let f = Fixture::new("methods");
    let delete = Request::delete("/api/state")
        .header("host", "localhost:5180")
        .body(Body::empty())
        .unwrap();
    assert_eq!(f.send(delete).await.0, StatusCode::METHOD_NOT_ALLOWED);
    assert_eq!(f.get("/api/nope").await.0, StatusCode::NOT_FOUND);
}

#[tokio::test]
async fn serves_the_app_for_every_page_url() {
    let f = Fixture::new("pages");
    for uri in ["/", "/invoices/abc", "/configuration"] {
        let (status, body) = f.get(uri).await;
        assert_eq!(status, StatusCode::OK, "{uri}");
        assert!(body.contains(r#"<div id="root">"#), "{uri}");
    }
}

#[tokio::test]
async fn keeps_one_backup_per_day_taken_before_the_first_change() {
    let f = Fixture::new("backup");
    // The first save has nothing to back up yet.
    assert_eq!(f.put(&save(0, "One", "[]")).await.0, StatusCode::OK);
    assert_eq!(f.backups(), 0);
    // The second save keeps a copy of what was there before it.
    assert_eq!(f.put(&save(1, "Two", "[]")).await.0, StatusCode::OK);
    assert_eq!(f.backups(), 1);
    // Further saves on the same day do not add more.
    assert_eq!(f.put(&save(2, "Three", "[]")).await.0, StatusCode::OK);
    assert_eq!(f.backups(), 1);

    let backup = fs::read_dir(f.dir.join("backups"))
        .unwrap()
        .next()
        .unwrap()
        .unwrap()
        .path();
    let copy = open_database(&backup).unwrap();
    let profile: String = copy
        .query_row(
            "SELECT value FROM settings WHERE key = 'profile'",
            [],
            |r| r.get(0),
        )
        .unwrap();
    assert!(
        profile.contains("One"),
        "the backup holds the data from before today's first change"
    );
}

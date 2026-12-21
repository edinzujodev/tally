# Tally

Tally is a small app for making your own invoices. Add your clients, write an invoice, and download it as a PDF. It works in English and Bosnian.

![Dashboard](docs/screenshots/dashboard.png)

All screenshots use made-up demo data.

## Features

- Invoices in English or Bosnian, exported to PDF
- Clients with their own currency and hourly rate
- Currencies: BAM, EUR, USD, GBP, CHF, JPY
- Line items per hour or per service, each with a date range
- Taxes, amount paid and balance due
- Dashboard of outstanding, overdue and paid invoices
- Time tracking that turns tracked hours into invoice lines
- Configuration page for your logo, business details, default notes and footer

<p>
  <img src="docs/screenshots/editor.png" alt="Invoice editor" width="49%">
  <img src="docs/screenshots/invoice-en.png" alt="Printed invoice in English" width="49%">
</p>

The PDF comes out in the invoice's language:

<img src="docs/screenshots/invoice-bs.png" alt="Printed invoice in Bosnian" width="49%">

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer and [Rust](https://rustup.rs).

```bash
git clone https://github.com/edinzujodev/tally.git
cd tally
npm install
npm start
```

Then open http://localhost:5180. The first start compiles the server, which takes a minute or two.

While developing, `npm run dev` starts the server and Vite with live reload (http://localhost:5173).

## How it works

- **App:** React 18 and Vite. PDF export runs in the browser.
- **Server:** a small Rust program ([server/](server)) built with axum and SQLite. It serves the app and saves your data to `data/tally.db`.
- **Private by default:** the server listens on `127.0.0.1` only, so nothing else on your network can reach your invoices, and it refuses requests that come from other websites.
- **Settings:** `PORT` (default 5180), `TALLY_DB` (database file) and `TALLY_DIST` (built app folder).

To back up your data, stop Tally and copy `data/tally.db`. The file is not committed to Git.

## Public demo

The hosted demo is the same app built with `VITE_STORAGE=browser`, so there is no server and no shared database. Each visitor's data stays in their own browser, and nobody else can see it. The demo build is configured in [vercel.json](vercel.json).

## Project layout

| Folder | What is in it |
|---|---|
| `src/` | The React app: pages, invoice document, translations |
| `server/` | The Rust server and SQLite storage |
| `scripts/` | `npm start` and `npm run dev` |
| `docs/screenshots/` | Images used in this README |

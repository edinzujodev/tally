# Tally

[![CI](https://github.com/edinzujodev/tally/actions/workflows/ci.yml/badge.svg)](https://github.com/edinzujodev/tally/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/live%20demo-Vercel-black?logo=vercel)](https://tally-zeta-sable.vercel.app)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

Tally is a self-hosted invoicing app **powered by a Rust server** (axum + SQLite) with a React + TypeScript interface. Add your clients, write an invoice, and download it as a PDF, in English, Bosnian, German, French or Spanish.

[![Rust](https://img.shields.io/badge/server-Rust-b7410e?logo=rust&logoColor=white)](server)
[![SQLite](https://img.shields.io/badge/database-SQLite-003b57?logo=sqlite&logoColor=white)](server)
[![React](https://img.shields.io/badge/UI-React-149eca?logo=react&logoColor=white)](src)

**[Try the live demo](https://tally-zeta-sable.vercel.app)**, no sign-up needed. Your data stays in your own browser.

![Dashboard](docs/screenshots/dashboard.png)

All screenshots use made-up demo data.

## Features

- Invoices in English, Bosnian, German, French or Spanish, exported to PDF; the app itself can be shown in any of them
- Clients with their own currency and hourly rate; archive clients you no longer bill
- Currencies: BAM, EUR, USD, GBP, CHF, JPY
- Line items per hour or per service, each with a date range
- Taxes with one-click presets (for example PDV 17%), amount paid and balance due
- Payment details (bank account, IBAN) printed on every invoice
- Invoice numbers you control: prefix, digits and an optional year
- Monthly repeat: create next month's invoice as a draft with one click
- Dashboard with three charts (invoiced per month, by status, top clients) and an Invoices page to add and manage invoices
- Invoices list with Unpaid / Pending / Paid / Archived tabs, date range, filters, sortable columns, paging and CSV export
- Invoice style: three layouts, a theme colour, and a drawn or typed signature printed on the PDF
- Expenses by category, and a Profit and loss report (net income, income vs expenses per month, top expenses)
- A bell that lists overdue invoices and invoices due within a week
- Safe data: automatic daily backup, JSON backup and restore, CSV export

## Screenshots

<p>
  <img src="docs/screenshots/invoices.png" alt="Invoices list" width="49%">
  <img src="docs/screenshots/editor.png" alt="Invoice editor" width="49%">
</p>
<p>
  <img src="docs/screenshots/reports.png" alt="Profit and loss report" width="49%">
  <img src="docs/screenshots/expenses.png" alt="Expenses" width="49%">
</p>
<p>
  <img src="docs/screenshots/configuration.png" alt="Configuration" width="49%">
  <img src="docs/screenshots/invoice-en.png" alt="Printed invoice in English" width="49%">
</p>

The PDF comes out in the invoice's language, here Bosnian:

<img src="docs/screenshots/invoice-bs.png" alt="Printed invoice in Bosnian" width="49%">

## Download

Grab the zip for your system from [Releases](https://github.com/edinzujodev/tally/releases), unzip it and run `tally-server`. No Node.js or Rust needed. Tally opens in your browser at http://localhost:5180.

The programs are not code-signed, so Windows SmartScreen or macOS Gatekeeper may warn you the first time. You can also build it yourself, as below.

## Run it from source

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

- **Server (Rust):** a small program ([server/](server)) built with axum and SQLite. It serves the app, saves your data to `data/tally.db`, takes a daily backup and has its own test suite.
- **App:** React 18, TypeScript, Vite, Tailwind CSS and shadcn/ui, with Recharts for the charts. PDF export runs in the browser.
- **Private by default:** the server listens on `127.0.0.1` only, so nothing else on your network can reach your invoices, and it refuses requests that come from other websites.
- **Settings:** `PORT` (default 5180), `TALLY_DB` (database file) and `TALLY_DIST` (built app folder), `TALLY_NO_OPEN` (set it to stop the browser opening on start).

Your data lives in `data/tally.db` (not committed to Git). Tally copies it once a day to `data/backups/` and keeps the last 14. You can also download a JSON backup from Configuration.

## Public demo

The [live demo](https://tally-zeta-sable.vercel.app) runs on [Vercel](https://vercel.com). It is the same app built with `VITE_STORAGE=browser`, so there is no server and no shared database. Each visitor's data stays in their own browser, and nobody else can see it. The demo build is configured in [vercel.json](vercel.json).

## Project layout

| Folder | What is in it |
|---|---|
| `src/` | The React app: pages, invoice document, translations |
| `server/` | The Rust server and SQLite storage |
| `scripts/` | `npm start` and `npm run dev` |
| `docs/screenshots/` | Images used in this README |

See [CONTRIBUTING.md](CONTRIBUTING.md) and the [changelog](CHANGELOG.md). Tally is released under the [MIT license](LICENSE).

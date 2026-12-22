<h1 align="center">Tally</h1>

<p align="center"><b>Free, open-source invoicing for developers and freelancers.<br>A Rust server and a SQLite file on your own computer. No account, no subscription.</b></p>

<p align="center">
  <a href="https://tally-zeta-sable.vercel.app"><b>See it in action</b></a> ·
  <a href="https://github.com/edinzujodev/tally/releases/latest"><b>Download</b></a> ·
  <a href="#run-it-from-source">Build from source</a>
</p>

<p align="center">
  <a href="https://github.com/edinzujodev/tally/actions/workflows/ci.yml"><img src="https://github.com/edinzujodev/tally/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://tally-zeta-sable.vercel.app"><img src="https://img.shields.io/badge/live%20demo-Vercel-black?logo=vercel" alt="Live demo"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green.svg" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/server-Rust-b7410e?logo=rust&logoColor=white" alt="Rust">
  <img src="https://img.shields.io/badge/database-SQLite-003b57?logo=sqlite&logoColor=white" alt="SQLite">
</p>

![Tally dashboard](docs/screenshots/dashboard.png)

Tally lets you add clients, write an invoice and download it as a PDF, in English, Bosnian, German, French or Spanish. It runs on your machine: a small Rust program ([axum](https://github.com/tokio-rs/axum) + SQLite) serves the app and keeps your data in one file you can back up, copy or open with any SQLite tool.

**Try it before you install it.** The [live demo on Vercel](https://tally-zeta-sable.vercel.app) is the same app. It has no server, so whatever you type stays in your own browser and nobody else sees it. When you like it, download Tally and run it on your computer for real use.

All screenshots in this README use made-up demo data.

## Why developers like it

- **Yours to run and to read.** MIT licensed, one Rust binary plus a React + TypeScript front end. Fork it, change it, send a pull request.
- **Your data is a file.** SQLite on disk (`data/tally.db`), a daily backup of the last 14 days, JSON backup and restore, CSV export.
- **Private by default.** The server listens on `127.0.0.1` only and refuses requests from other websites.
- **Nothing to sign up for.** Unzip it, run `tally-server`, and your browser opens.
- **Tested.** Rust integration tests for the API, Vitest for the app, and CI on every push.

## What it does

- **Invoices to PDF**, in five languages. The app itself can be shown in any of them.
- **Setup guide** on first run: language, business, payment details, defaults, numbering, taxes and invoice look, in a few steps you can skip.
- **Clients** with their own currency and hourly rate. Archive the ones you no longer bill.
- **Line items** per hour or per service, each with a date range.
- **Taxes** with one-click presets (for example PDV 17%), amount paid and balance due.
- **Payment details** (bank account, IBAN) printed on every invoice.
- **Invoice numbers you control**: prefix, digits and an optional year.
- **Monthly repeat**: create next month's invoice as a draft with one click.
- **Invoice list** with Unpaid, Pending, Paid and Archived tabs, a date range, filters, sortable columns, paging and CSV export.
- **Invoice style**: three layouts, a theme colour taken from your logo or picked by you, and a drawn or typed signature.
- **Expenses and Profit and loss**: record what you spend, then see net income, income against expenses per month and your biggest costs.
- **Dashboard** with three charts, and a bell for overdue invoices and invoices due within a week.

## Screenshots

<p>
  <img src="docs/screenshots/invoices.png" alt="Invoices list" width="49%">
  <img src="docs/screenshots/editor.png" alt="Invoice editor" width="49%">
</p>
<p>
  <img src="docs/screenshots/setup.png" alt="First-run setup guide" width="49%">
  <img src="docs/screenshots/configuration.png" alt="Configuration" width="49%">
</p>
<p>
  <img src="docs/screenshots/reports.png" alt="Profit and loss report" width="49%">
  <img src="docs/screenshots/expenses.png" alt="Expenses" width="49%">
</p>

The PDF comes out in the invoice's language, here English and Bosnian:

<p>
  <img src="docs/screenshots/invoice-en.png" alt="Printed invoice in English" width="49%">
  <img src="docs/screenshots/invoice-bs.png" alt="Printed invoice in Bosnian" width="49%">
</p>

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

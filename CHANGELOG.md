# Changelog

## Unreleased

- Dashboard redesigned: a "To collect" card, income, expenses and net income, a chart of invoiced against spent, a "Needs attention" list, and cleaner status and top-client cards

## 0.3.0 (2026-12-22)

- The logo's main colours are offered as theme colours, and "Use my logo's colour" saves a named theme
- The BAM currency is shown as "BiH Convertible Mark" so it fits the dropdowns
- PDF export no longer loads its libraries on demand, which could fail with "Failed to fetch dynamically imported module"
- Configuration is now organised into Business, Invoices, Appearance and Your data, with a save bar that appears when something changed
- A step-by-step setup guide on first run (language, business, payment, invoice defaults, numbers and taxes, look); it can be skipped or rerun from Configuration
- New look: white sidebar with a New invoice button, indigo accent, soft cards
- Invoices list: Unpaid / Pending / Paid / Archived tabs, date range, filters, sortable columns, paging, CSV export, and archiving invoices
- Invoice style: Classic, Modern or Minimal layout, theme colour and a drawn or typed signature (per invoice, with defaults in Configuration)
- Expenses and a Profit and loss report
- Notifications bell for overdue and soon-due invoices
- The server now stores expenses (older saves without them still work)
- Rebuilt the interface with shadcn/ui (Radix + Tailwind CSS), Recharts and Lucide icons: sidebar layout, cards, tables, dialogs and toasts
- The whole UI is now TypeScript, with `npm run typecheck` in CI
- An Invoices page (with the Add invoice button); the Dashboard now shows three charts instead of the invoice list
- German, French and Spanish, for invoices and for the app itself
- First-run setup: choose a database on this computer or this browser
- Deleting asks in a popup instead of the browser dialog

## 0.2.0

### Added
- Payment details (bank account, IBAN) in Configuration and on every invoice
- Invoice numbering settings: prefix, number of digits, optional year
- Tax presets, such as PDV 17%, as one-click buttons on the invoice
- Archive clients you no longer bill, and bring them back later
- Monthly repeat: create next month's invoice as a draft with one click
- Download a JSON backup, restore from it, and export invoices as CSV
- Automatic daily database backup in `data/backups` (the last 14 days are kept)
- The app itself can be shown in Bosnian
- Tests for the app and the server, and GitHub Actions checks
- Ready-to-run downloads for Windows, Linux and macOS (no Rust needed)

### Removed
- Time tracking. Tally is for writing invoices.

## 0.1.0

- Invoices in English or Bosnian with PDF export
- Clients with their own currency and hourly rate
- Rust server with SQLite storage, and a public demo that keeps data in the browser

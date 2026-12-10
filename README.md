# Tally

Tally is a small app for making your own invoices. Add your clients, write an invoice, and download it as a PDF.

It is built with React 18 and Vite. There is no server or account: all data is stored in your browser (localStorage).

## Features

- Invoices in English or Bosnian, exported to PDF
- Clients with their own currency and hourly rate
- Currencies: BAM, EUR, USD, GBP, CHF, JPY
- Line items per hour or per project, each with a date range
- Taxes, amount paid and balance due
- Dashboard of outstanding, overdue and paid invoices
- Time tracking that turns tracked hours into invoice lines
- Configuration page for your logo, business details, default notes and footer

## Run it

```bash
git clone https://github.com/edinzujodev/tally.git
cd tally
npm install
npm run dev
```

Then open http://localhost:5180. For a production build, run `npm run build` and then `npm run preview`.

## First steps

1. Open **Configuration** and enter your business details and logo.
2. Add a client under **Clients**.
3. Choose **Add invoice**, pick the client, add your lines and click **PDF**.

## Your data

Data stays in the browser you use. Clearing site data or switching browsers starts empty.

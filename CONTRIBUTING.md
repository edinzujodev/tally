# Contributing

Thanks for helping with Tally.

## Set up

You need Node.js 20 or newer and [Rust](https://rustup.rs).

```bash
npm install
npm run dev      # server on :5180 and the app with live reload on :5173
```

## Before you open a pull request

```bash
npm test                                          # app tests
npm run build                                     # production build
cargo fmt --manifest-path server/Cargo.toml --check
cargo clippy --manifest-path server/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path server/Cargo.toml      # server tests
```

GitHub Actions runs the same checks.

## Translations

The app is written in English. Other languages live in `src/lib/ui-bs.ts`, `ui-de.ts`, `ui-fr.ts` and `ui-es.ts`, keyed by the English text. Wrap new text in `tr('...')` and add its translation to every file; a test fails if one is missing. Invoice wording is in `src/lib/i18n.ts`. To add a language, add it there, add a `ui-xx.ts` dictionary and register it in `src/lib/ui.ts`.

## Your data

Never commit `data/`, backups or real client details. Screenshots in `docs/` must use made-up data.

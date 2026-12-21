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

The app is written in English. Other languages live in `src/lib/ui-bs.js`, `ui-de.js`, `ui-fr.js` and `ui-es.js`, keyed by the English text. Wrap new text in `tr('...')` and add its translation to every file; a test fails if one is missing. Invoice wording is in `src/lib/i18n.js`. To add a language, add it there, add a `ui-xx.js` dictionary and register it in `src/lib/ui.js`.

## Your data

Never commit `data/`, backups or real client details. Screenshots in `docs/` must use made-up data.

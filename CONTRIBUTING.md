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

The app is written in English. Bosnian text lives in `src/lib/ui-bs.js`, keyed by the English text. Wrap new text in `tr('...')` and add its Bosnian version there. Text without a translation shows in English.

## Your data

Never commit `data/`, backups or real client details. Screenshots in `docs/` must use made-up data.

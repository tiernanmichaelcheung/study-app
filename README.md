# Study — offline flashcards and tests

A local-first installable web app for Android, iPhone and desktop. No account, backend or application store. Only two learning modules ship: Flashcards and Tests. Both use the same card and star service.

## Quick start

1. Install Node.js 24 LTS, Git and Visual Studio Code.
2. In the project directory, run:
   ```sh
   npm install --global pnpm@11.25.0
   pnpm install --frozen-lockfile
   pnpm dev
   ```
3. Open the localhost URL that Vite prints. Create a set in Library or import a CSV/TSV.
4. To test a production PWA build: stop the dev server, then `pnpm build` and `pnpm preview`. Open the preview URL and wait for the offline-ready notification before switching off the network.
5. See the top-level SETUP.md in the supplied kit for GitHub, VS Code, hosting and phone installation.

## Commands

| Command | Purpose |
|---|---|
| `pnpm dev` | Development with hot reload |
| `pnpm check` | Typecheck, lint, dependency boundaries, unit/integration tests and build |
| `pnpm exec playwright install chromium` | Install the browser used by end-to-end tests |
| `pnpm test:e2e` | Test a previously built app using Chromium |
| `pnpm create-module example` | Scaffold a new module |
| `pnpm format` | Format source and tests |

## Features

- Create, edit, import and export two-sided sets (text and raster images).
- Flashcards: flip, reverse, shuffle, next/previous, star/unstar, starred-only or unstarred-only, resume.
- Tests: choice, written, true/false, reverse/mixed direction, selected card filter, feedback, scores, review, stars and retry.
- Remote catalog with explicit downloads, hash validation and atomic replacement.
- Local database, full ZIP backup/restore, day/night theme and scoped module overrides.
- PWA app updates are offered outside individual practice routes.
- No FSRS, analytics, authentication or cloud sync.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Module guide](docs/MODULE_GUIDE.md)
- [Dataset format](docs/DATASET_FORMAT.md)
- [Testing and release checklist](docs/TESTING.md)
- [Contributor constraints](AGENTS.md)

Public Pages assets can be read by anybody. Do not publish private data or copyrighted material without permission. Export backups outside the app; PWA storage may be evicted or cleared. The app is a starter project, not a guarantee against all data loss or regressions.

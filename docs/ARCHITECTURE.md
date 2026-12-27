# Architecture

## Ownership boundaries

- `src/app` is the composition root: route definitions, module discovery, global shell.
- `src/platform/contracts` owns the stable card/dataset and module formats.
- `src/platform/cards/service.ts` owns all shared study operations; both learning modules call it.
- `src/platform/database` owns IndexedDB tables and schema migrations.
- `src/platform/datasets` implements remote catalog downloads and import/export.
- `src/platform/media` validates raster images and calculates SHA-256.
- `src/platform/backups` exports and transactionally replaces local state after validation.
- `src/platform/theme` controls CSS tokens and scoped overrides.
- `src/platform/updates` handles the service worker's user-controlled update prompt.
- `src/shared` contains reusable UI, hooks and utility functions.
- `src/pages` manages library/home/settings, rather than a learning module.
- `src/modules/<id>` owns module-specific presentation and logic.

Modules may import shared components and public platform contracts/services but never other modules or app/page internals. ESLint and the AST-based boundary checker reject forbidden static imports and literal dynamic imports. This is an architectural check, not a security sandbox: all modules execute trusted app code in one origin. Avoid dynamic computed imports that bypass the checker.

## Storage

Dexie database `study-v1`; schema version 1. Card and star keys are compound `[datasetId+cardId]` (cards use id), not array positions. Set updates keep stable IDs. Stars remain after dataset removal; test snapshots preserve question and media references used at the time of assessment. Media is deduplicated by hash; old media is retained to avoid breaking historical tests, so disk usage may grow.

`study.install()` validates the new dataset, verifies all images are present, prepares their blobs and atomically writes media, cards and dataset metadata in one IndexedDB transaction. No rows are replaced before the transaction. Download staging is held in memory and limited to 350 MB; use considerably smaller sets on phones.

`study.getCards()` combines cards with separate stars in a single read transaction. Dexie live query refreshes the UI when rows change. The test engine creates a snapshot so a remote update cannot change an in-progress test.

Backup restore explicitly replaces all local tables in one transaction. It is not a merge or sync. Keep a pre-restore export.

## Hosting and updates

Each GitHub repository publishes only its built output. The app's Workbox service worker precaches all application assets, including lazy module chunks; dataset files are not runtime dependencies. The application uses HashRouter so refreshing on GitHub Pages requires no server rewrite.

App updates are cached as a waiting worker and offered outside practice routes. Other open tabs may still hold old code; do not open multiple versions during upgrades. New DB schema changes should be additive, tested against old fixtures, and never silently destructive. Reverting JavaScript does not reverse database changes.

The dataset repo generates a catalog from source sets. The user opens Discover, refreshes and downloads/updates explicitly. On failure the previous installed version remains usable. Each published set lives under a versioned/content-hashed path, but old hosted files may disappear on redeployment; refresh the catalog and retry if a download overlaps publishing.

## Theme

CSS variables in `styles.css`: background, surface, foreground, muted, accent, accent-foreground, border, radius, font. ThemeRoot honors system/light/dark. Modules can selectively override tokens within ModuleTheme; do not write unscoped global rules or mutate document styling from a module.

## Security and privacy

Trusted source code only; remote JSON and images are data (no executable plugins, SVG, HTML or arbitrary scripts). Request URLs use HTTPS except loopback development. Requests omit credentials and block redirects, and media paths use a constrained relative format. Hash checks detect corruption, not malicious publishers: trust the catalog source and GitHub account.

GitHub Pages projects for one account generally share the origin. Do not host untrusted code elsewhere on that same origin. Separate path scopes prevent SW route overlap but do not enforce origin-level storage isolation. No telemetry. Keep secrets out of code, environment files, public sets and backups.

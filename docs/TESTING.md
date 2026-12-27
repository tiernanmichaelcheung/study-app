# Testing and releasing

## Every change

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm exec playwright install chromium
pnpm test:e2e
```

`pnpm check` runs TypeScript, lint and boundary checks, Vitest and production build. Playwright uses the production preview, not the dev server. The GitHub Actions workflows do both before deploying. On Linux, `pnpm exec playwright install --with-deps chromium` also installs system libraries.

## Regression checklist

- Create and import a set, edit it, export it and import the export.
- Flashcards: forward/reverse, flip, star/unstar, shuffle, starred and unstarred filter, navigation, resume after closing.
- Tests: all types, star filter, reverse/mixed, score, instant feedback, reload unfinished session, star mistake, retry and history.
- Ensure image-only cards work in both directions; incompatible written questions should be omitted.
- Download sample catalog; toggle airplane mode; navigate to both modules and display images.
- Simulate interrupted download, invalid JSON, corrupt hash, invalid path or missing file; old installed content must remain.
- Back up and restore separately on a fresh test profile. Verify stars, sets, images and results.
- Test system, light and dark themes; zoom images; use keyboard and touch.
- Test update while practicing and after leaving the module. Verify old sessions and data.
- Test physical iOS Safari Home Screen and Android Chrome installation. Chromium automation is not proof of iOS behavior.

Before adding a DB schema version, add a fixture representing the old database and a migration test. Never delete a released migration. CI cannot prove zero regressions.

## Releases and rollback

Use a feature branch and pull request. Require CI's check job on main, restrict deployment to main, and keep Git tags for known-good releases. To undo a bad change, revert the commit and push the revert through the checks. This does not restore erased user data or undo DB migrations. Shared dataset rollback requires publishing the known-good content as a higher version; keep IDs stable.

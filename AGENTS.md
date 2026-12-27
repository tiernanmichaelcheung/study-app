# Development instructions

- Keep initial product small: Flashcards and Tests only, plus shared Library/Settings.
- Modules own UI and pure logic; never directly import other module internals.
- Shared card/star state belongs in the platform; do not duplicate it in module databases.
- Use strict TypeScript; avoid `any`, global styles in modules and cosmetic rewrites unrelated to the task.
- Preserve IDs, import schema versions, stored user data and existing public behavior.
- Never edit an already-released Dexie schema version or silently delete local state.
- For new functionality, add a focused regression test. Run `pnpm check` and `pnpm test:e2e` before claiming verified behavior.
- Use theme tokens; module overrides must remain scoped.
- Dataset data must not become executable code. No backend, telemetry or cloud sync unless explicitly requested.
- Document new commands and known limitations. Do not automatically publish on behalf of the owner.

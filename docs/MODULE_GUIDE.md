# Add a module

```sh
pnpm create-module geography
pnpm dev
```

The generator creates `src/modules/geography/manifest.ts`, `entry.tsx`, a logic file and test. Build-time discovery in `app/moduleRegistry.ts` automatically adds the module to Home. It is part of the app release, not executable code downloaded through datasets.

1. Implement the module UI in entry/components.
2. Put pure logic in engine and test it.
3. Use `study.getDatasets()`, `study.getCards(id, 'starred')`, `study.setStarred(id, cardId, true)` for shared material. Use `useCards` for reactive stars.
4. Use `study.getModuleValue('geography', key)` and `study.setModuleValue('geography', key, value)` for isolated data. Validate unknown values with Zod and version your stored data.
5. For additional routes, use module-internal view state or extend the platform routing contract deliberately. Do not import other modules.
6. Run `pnpm check` and `pnpm test:e2e`. Keep a focused PR.

## Theme override

In the module's manifest:

```ts
theme: {
  light: { accent: '#15803d', 'accent-foreground': '#fff' },
  dark: { accent: '#4ade80', 'accent-foreground': '#092112' }
}
```

All other tokens inherit the application theme. Check contrast and both themes on mobile. Custom CSS should be scoped to the module (use a unique class or CSS Modules). Do not replace shared styling globally.

## Contracts

`LearningModule.apiVersion` is 1. Changes to required properties need deliberate compatibility tests. Optional fields can be added. For future non-card datasets, add a new versioned contract/registry capability, rather than forcing map models into Card.

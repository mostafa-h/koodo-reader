---
applyTo: "src/**/*.{ts,tsx}"
---

# TypeScript / React guidelines

## Components

- Function components with hooks. `index.tsx` only re-exports `component.tsx`; props are typed
  in `component.tsx`, shared types in a `types.ts` beside it
- Import a component's CSS in the component itself
- Use the design tokens in `public/assets/styles/theme.css`; Tailwind classes take the `tw:` prefix

## State

- One Zustand store, `src/store/useAppStore.ts`. Select single fields:
  `useAppStore((s) => s.manager.books)`
- No Redux, `connect`, `withRouter` or `withTranslation`
- Settings go through `ConfigService`, records through `DatabaseService`

## Text

- Use `t("key")` for all visible text and add the key to `en.json`

## Reader

- `src/engine/` is the book engine (foliate-js and pdf.js); `src/pages/openReader/` is the reader
- Book frames run no scripts: attach listeners from the parent page
- Keep the stored position, note and bookmark formats readable (`src/engine/reader/legacy.ts`)

## Errors and tests

- Show failures with the existing toasts or dialogs; don't swallow them
- Put logic that needs no page in its own function and test it with Vitest

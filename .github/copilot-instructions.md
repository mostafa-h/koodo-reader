# ebuck readeer: code review standards

ebuck readeer is a **Tauri 2 + React 19 + Zustand** ebook app, a fork of Koodo Reader.
[AGENTS.md](../AGENTS.md) describes the code. Path-specific rules are in `.github/instructions/`.

## Security

- Book content is untrusted. Pages stay in sandboxed frames without scripts; clean any HTML
  taken from a book before it reaches the app's own page
- Never log tokens, passwords or full book paths
- Flag new `eval()` calls, and any hardcoded key or secret
- New Tauri commands and capabilities: check their input and grant only what is needed
- Data goes only where the user sent it (their WebDAV, a plugin they added). No tracking

## Performance

- Throttle resize, scroll and mouse-move handlers (`throttle` in `src/utils/throttle.ts`)
- Load large libraries (pdf.js, document converters) only when needed
- Release object URLs, listeners and book documents when the reader closes

## Quality

- All visible text goes through `t("key")`, with the key in `src/assets/locales/en.json`
- Avoid `any`; remove dead code and unused imports
- Positions, notes and bookmarks keep the stored formats described in `docs/ROADMAP.md`, so
  existing libraries keep working
- Changes to `src/engine/` or `src/pages/openReader/` need a try with a real EPUB and PDF, on a
  desktop and a phone size

## Style

- Be specific, explain why, and put security and data loss before style

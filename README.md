# Aionic

Modular office suite. Shared packages live in `packages/`; each app lives in `apps/`.

- `packages/core`: shared, app-agnostic logic (undo/redo command history).
- `apps/cheatsheet-studio`: Phase 0 of the Offline Cheatsheet Studio (Tauri v2 + React + TypeScript).
  The `.csheet.json` schema is in `src/schema/cheatsheet.ts`.
- `docs/`: architecture and implementation plans.

Future apps (document writer, presentation maker, sheet editor) go in `apps/` and reuse `packages/core`.

## Commands

    npm install
    npm run typecheck
    npm run build
    npm run dev:cheatsheet

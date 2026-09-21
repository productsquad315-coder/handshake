# Handshake Repository Baseline

## Repository
- **Project name:** Handshake
- **Current branch:** main
- **Git status:** Clean baseline established
- **Existing remote status:** REMOTE_REQUIRED (None configured)

## Architecture
- **Major applications/packages:** Electron desktop application (React frontend, Node/Electron backend)
- **Electron structure:** 
  - `electron/main.ts` (Main Process)
  - `electron/preload.ts` (IPC Boundary)
  - `electron/playwrightLinkedIn.ts` (Headless automation engine)
- **Frontend:** React 18, Vite, Tailwind CSS, Lucide icons
- **Backend/services:** Better-SQLite3 local database, IPC bridged services
- **Provider architecture:** DI architecture for Sourcing, Enrichment, People Discovery, Contact, and Messaging.

## Build
- **Package manager:** npm
- **Install command:** `npm install`
- **Development command:** `npm run dev`
- **Production build command:** `npm run build`
- **Packaging command:** `npm run desktop:build` or `npm run electron:package` (using electron-builder)

## Runtime
- **Local storage:** Frontend `localStorage` adapted through `LocalStorageAdapter` for mock backend.
- **Databases:** `better-sqlite3` supported but currently abstracted.
- **Browser automation/runtime state:** Playwright automation driving local Chromium instance. State, profiles, and diagnostics stored in `%APPDATA%/Handshake/` (outside the repo).
- **Environment variables:** Configured through `.env` (ignored by Git) and secure Electron store.

## Git Policy
- **Tracked source:** `src/`, `electron/`, `public/`, config files (`package.json`, `vite.config.ts`, etc.)
- **Ignored generated artifacts:** `dist/`, `dist-electron/`, `release/`, `build/`, `out/`
- **Ignored secrets:** `.env`, `.env.*`
- **Ignored runtime state:** `userData/`, `.auth/`, `session/`, `*.log`, `*.db`, `*.sqlite`, `diagnostics/`

## Current Product State
The repository contains the working Handshake platform with the complete Provider architecture, ICP segmentation, and UI scaffolding.

**Important Note on LinkedIn Functionality:**
The current LinkedIn automation/filtering/decision-maker discovery path remains unresolved and is preserved in its current diagnostic state. The code has NOT been modified to fix these bugs for this baseline commit.

## Validation 
- **Typecheck & Build:** Successfully executed `npm run build` with `tsc -b && vite build`.
- **Lint:** The `eslint` command is defined but the `eslint` package is missing from dependencies, skipping.
- **Tests:** No automated test suite script defined in package.json (run-*.ts files exist but aren't mapped to standard npm test).

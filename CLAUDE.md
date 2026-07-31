# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project Overview

**Fortachones** is a React Native (Expo) household bill management app. It lets roommates track monthly utility bills (gastos comunes, arriendo, luz, agua, gas, internet), upload receipts, mark them as paid, and manage a shared wishlist of future purchases. The backend is InsForge (BaaS).

## Commands

```bash
npm start          # Start Expo dev server (scan QR for device)
npm run android    # Start with Android emulator
npm run ios        # Start with iOS simulator
npm run web        # Start web version
```

There are no lint or test scripts configured.

## Environment Variables

Create a `.env` file at the project root with:

```
EXPO_PUBLIC_INSFORGE_URL=https://your-app.region.insforge.app
EXPO_PUBLIC_INSFORGE_ANON_KEY=your-anon-key
```

The InsForge client (`src/lib/insforge.ts`) throws at startup if these are missing.

## Architecture

### Routing — Expo Router file-based

```
app/
  _layout.tsx              # Root layout: auth guard, notification permissions
  (auth)/login.tsx
  (auth)/register.tsx
  (tabs)/_layout.tsx       # Tab bar: Historial / Inicio / Compras
  (tabs)/index.tsx         # Dashboard: monthly category grid
  (tabs)/history.tsx       # Annual summary
  (tabs)/compras-futuras.tsx
  document/[categoriaId].tsx  # Modal: upload/view a single bill
```

The root layout redirects to `/(tabs)` or `/(auth)/login` based on `useAuthStore`.

### State — Zustand stores

| Store | File | Purpose |
|---|---|---|
| `useAuthStore` | `src/features/auth/authStore.ts` | Current user + auth loading state |
| `useDocumentStore` | `src/features/documents/documentStore.ts` | Selected month/year + category-document pairs |
| `useThemeStore` | `src/features/theme/themeStore.ts` | Dark/light palette toggle |
| `useTabNavStore` | `src/features/nav/tabNavStore.ts` | Previous tab index for animated transitions |

### Services (InsForge calls)

- `src/features/auth/authService.ts` — register, login, logout, session, auth listener
- `src/features/documents/documentService.ts` — CRUD for `documentos` table + Storage upload
- `src/features/compras/comprasService.ts` — CRUD for `compras_futuras` table + Storage upload with signed URLs

Services return `RespuestaApi<T>` (`{ datos, error }`) defined in `src/types/index.ts`.

### Design system

All colors, spacing, font sizes, and border radii are in `src/lib/constants.ts`. Components consume the active palette via `useThemeStore().colores` (a `Colores` object). Two palettes exist: `COLORES_DARK` (default) and `COLORES_LIGHT`.

### Database schema (InsForge / PostgreSQL)

Core tables: `perfiles`, `hogares`, `documentos`, `compras_futuras`. SQL migrations are in `migrations/`. RLS is enabled on all tables; the helper `usuario_en_hogar(hogar_id)` checks that the authenticated user belongs to the given household.

Storage bucket: `Documentos`. Document paths follow `{hogar_id}/{anio}/{mes_padded}/{categoria}.{ext}`. Compra photos use `compras/{hogar_id}/{timestamp}.{ext}`. Storage URLs stored in the DB are always HTTPS signed URLs (1 h TTL), refreshed on every read.

### Key conventions

- All user-facing strings are in Spanish.
- Zustand stores expose setter actions directly on the store object (no separate actions file).
- File-to-blob conversion for uploads handles both web (`fetch(uri).blob()`) and native (base64 via `expo-file-system`) in a shared `uriABlob` helper duplicated in each service file.
- `expo-document-picker` and `expo-image-picker` are used for file selection; `expo-secure-store` for token persistence.
- Notification reminders fire on days 1, 5, and 10 of the month (`DIAS_RECORDATORIO`) for pending categories.

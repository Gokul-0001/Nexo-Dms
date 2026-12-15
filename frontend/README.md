# NEXO DMS: Frontend

React 18 + TypeScript + Vite + **Tailwind CSS v4** + Radix UI + lucide icons.
Runs entirely on demo data (browser localStorage) until the backend exists.

## Run

From the project root: `npm install`, then `npm run dev` (http://localhost:5173).
Demo login: `admin@nexo.com` / `demo123` (all demo accounts are listed in the root README).

Other scripts (inside `frontend/`):

| Command | What it does |
| --- | --- |
| `npm run check` | Type-check + lint + tests (run before sharing code) |
| `npm run lint` / `lint:fix` | ESLint (also enforces the folder rules below) |
| `npm run format` | Prettier (sorts Tailwind classes too) |
| `npm test` / `test:watch` | Vitest unit tests (`*.test.ts` next to the code) |
| `npm run build` / `preview` | Production build |

Errors: a render error in one page shows a friendly message (`app/ErrorBoundary.tsx`) and the sidebar keeps working. Unknown URLs show `app/NotFoundPage.tsx`.

## Folder structure

```
src/
  app/            App shell: routes.tsx, navigation.ts, layout/ (Sidebar, Header, AppLayout)
  shared/         Used by every feature (never imports from features/)
    ui/           Design system, one file per component (Button, Input, Card, Modal, Table, Badge, IconTile...)
                  Import everything from '@/shared/ui'
    api/          contract.ts (what the backend must provide), index.ts (the switch), mock/ (demo backend)
    hooks/  lib/  types/
    styles/index.css   Design tokens + Tailwind theme (colors, font, radius, dark mode)
  features/       One folder per business area / service
    marketing/    pages/, components/, lib/, types.ts, constants.ts, navigation.ts, routes.tsx
    clients/ team/ finance/ reports/ activity/ settings/ dashboard/ auth/
```

Rules:
1. `shared/` never imports from `features/` (except the data layer: `shared/api`, `shared/types`). A feature may use another feature's `lib/`, `types` and `constants`, or its root `index.ts`, but never its `pages/` or `components/`. ESLint enforces this.
2. Pages stay thin; pieces used by one area live in that area's `components/`.
3. A component moves to `shared/ui` only when a second area needs it.
4. No custom CSS files: use Tailwind classes. Colors come from tokens (`bg-card`, `text-muted-foreground`, `border-border`, `bg-primary`), so light and dark mode both work.
5. Merge conditional classes with `cn()` from `@/shared/lib/cn`.

## Look and feel

- Change colors, radius or font in one place: `src/shared/styles/index.css` (`:root` = light, `.dark` = dark).
- Font: Inter, bundled locally (`@fontsource-variable/inter`), so it works offline.
- Icons: lucide-react. `Icon` is the plain icon and `IconTile` is the colored rounded "sticker" tile. Register new icons in `shared/ui/icon.tsx`.
- Dark mode is a `dark` class on `<html>`, handled by `useTheme()`.

## Add a new service (e.g. Web Design)

1. Create `src/features/webdesign/` with `pages/`, `components/`, `navigation.ts`, `routes.tsx`.
2. Register `navigation.ts` in `app/navigation.ts` (`services`) and `routes.tsx` in `app/routes.tsx`.
3. Add its page keys for permissions in `shared/api/mock/seed.ts` (`PAGE_KEYS`).

## Connect the real backend

Screens only call `api` from `src/shared/api/index.ts`. `contract.ts` lists every method and its types.
Write a `httpApi` that implements `Api` (fetch calls to your server) and change one line in `index.ts`:
`export const api: Api = httpApi;`. No page needs to change.

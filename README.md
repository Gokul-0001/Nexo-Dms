# NEXO DMS

Client and social media operations system for the NEXO agency: clients, monthly packages, the content
pipeline (script → shoot → editing → posting), Meta Ads results, payments, team roles and reports.

**Status:** frontend only. It runs on demo data stored in the browser (localStorage). The backend comes next.

## Requirements

- Node.js 18 or newer (includes npm)

## Run it

```bash
npm install     # first time only; also installs the frontend
npm run dev     # starts the app at http://localhost:5173
```

Other commands, from the project root:

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app for development |
| `npm run build` | Type-check and build for production into `frontend/dist` |
| `npm run preview` | Serve the production build locally |

Code checks (type-check, lint, tests) run from `frontend/`: `npm run check`.

## Demo logins

Password for every account: `demo123`

| Email | Role | Sees |
| --- | --- | --- |
| `admin@nexo.com` | Admin | Everything, including settings, roles and payments |
| `lead@nexo.com` | Team Lead / Manager | All client work and approvals; payments view-only |
| `diya@nexo.com` | Script Writer | Only content they work on |
| `rohit@nexo.com` | Cameraman | Only content they work on |
| `sana@nexo.com` | Editor | Only content they work on |
| `nisha@nexo.com` | Social Media Manager | Only content they work on |
| `priya@nexo.com` | Finance | Billing, expenses and payments |

To reset the demo data, clear the site's local storage in the browser and reload.

## Main features

- **Clients**: client records, active/inactive history, content pillars, Drive folder.
- **Packages**: reels / posters / stories per month, service fee + ads budget, 50% advance and 50% balance.
  Work stays locked until the advance is received.
- **Content pipeline**: Script → Shoot schedule → Shoot & upload → Editing / Design & approval → Posting,
  each with its own statuses, deadlines, required fields, approvals and a full activity history.
  General Posts skip the shoot stages.
- **Meta Ads & leads**: amount spent, leads, converted, cost per lead and conversion rate.
- **Dashboard**: client pipeline board and delayed items with owner and reason.
- **Team & roles**: Admin, Team Lead / Manager and team roles with page-level permissions.
- **Billing, expenses, reports and activity log.**

## Project layout

```
package.json     root scripts (run the frontend from here)
frontend/        the web app (React + TypeScript + Vite + Tailwind)
                 see frontend/README.md for the code structure and rules
```

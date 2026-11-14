# CIVORA — Project Structure

This document explains the purpose of every major directory and file in the CIVORA workspace.

---

## Root

```
CIVORA/
├── frontend/          React + Vite single-page application
├── backend/           Django REST API
├── docs/              Project documentation (this file and future design docs)
├── .agents/           Ponytail and Graphify agent skills — do not modify
├── graphify-out/      Graphify knowledge graph output — auto-generated
├── AGENTS.md          Ponytail coding rules applied to all agents in this repo
├── .gitignore         Root gitignore (node_modules, .venv, .env, build output)
└── README.md          Setup and run instructions
```

---

## `frontend/`

The React application served to users in a browser.

```
frontend/
├── public/
│   └── favicon.svg            Browser tab icon
├── src/
│   ├── assets/                Static assets (images, fonts) imported by components
│   ├── components/            Reusable UI components shared across pages
│   │   └── StatusBadge.jsx    Connection status indicator (checking / connected / error)
│   ├── layouts/               Page layout wrappers (navigation, sidebar) — added in Part 2+
│   ├── pages/                 One file per route/screen
│   │   └── WelcomePage.jsx    Part 1 entry screen with live backend connection status
│   ├── routes/
│   │   └── AppRouter.jsx      React Router v7 route definitions — add new routes here
│   ├── services/
│   │   └── api.js             Centralised Axios instance — all API calls go through this
│   ├── hooks/                 Custom React hooks — added as needed in Part 2+
│   ├── utils/                 Pure helper functions — added as needed
│   ├── App.jsx                Root component — renders AppRouter
│   ├── main.jsx               Vite entry point — mounts App into #root
│   └── index.css              Global styles: Tailwind v4 import + CSS design tokens
├── .env                       Local environment variables (Git-ignored)
├── .env.example               Environment variable template (committed)
├── .gitignore                 Ignores node_modules/, dist/, .env
├── index.html                 Vite HTML shell with <div id="root">
├── package.json               npm dependencies and scripts
└── vite.config.js             Vite config: @vitejs/plugin-react + @tailwindcss/vite
```

### Key conventions

- **All API calls** go through `src/services/api.js`. Never call `axios` directly in a component.
- **New pages** get their own file in `src/pages/` and a route in `src/routes/AppRouter.jsx`.
- **Shared UI** (buttons, badges, cards) lives in `src/components/`. Page-specific UI stays in the page file.
- **Environment variables** must be prefixed `VITE_` to be accessible in the browser.

---

## `backend/`

The Django REST API. Runs separately from the frontend.

```
backend/
├── config/                    Django project package (settings, URLs, WSGI/ASGI)
│   ├── settings.py            All Django settings — reads secrets from .env via python-dotenv
│   ├── urls.py                Root URL config — API routes registered under /api/
│   ├── wsgi.py                WSGI entry point (gunicorn in production)
│   └── asgi.py                ASGI entry point (for future async/WebSocket support)
├── core/                      Core app — health check and shared utilities
│   ├── views.py               GET /api/health/ endpoint
│   ├── urls.py                URL patterns for core app
│   ├── apps.py                Django AppConfig
│   └── __init__.py
├── apps/                      Future feature apps live here (e.g. apps/employees/, apps/assets/)
│   └── .gitkeep               Placeholder — remove when first app is added
├── .venv/                     Python virtual environment (Git-ignored)
├── manage.py                  Django management command runner
├── requirements.txt           Pinned Python dependencies
├── db.sqlite3                 SQLite database — dev only (Git-ignored)
├── .env                       Local secrets and config (Git-ignored)
├── .env.example               Environment variable template (committed)
└── .gitignore                 Ignores .venv/, __pycache__, db.sqlite3, .env
```

### Key conventions

- **Never import** from `django.conf.settings` for secrets — read them in `settings.py` only.
- **New feature apps** go in `backend/apps/` as Django apps, then get registered in `INSTALLED_APPS`.
- **New API routes** are added in the app's own `urls.py` and included in `config/urls.py`.
- **Database**: SQLite by default. Set `DB_ENGINE=django.db.backends.postgresql` in `.env` to switch.
- **Virtual environment**: always activate before running any `python manage.py` command.

---

## `docs/`

Project documentation. Add design decisions, API specs, and Part-by-Part planning notes here.

```
docs/
└── PROJECT_STRUCTURE.md    This file
```

---

## `.agents/`

Ponytail and Graphify configuration for AI coding agents. Do not modify these files manually.

```
.agents/
├── rules/
│   └── graphify.md          Always-on rule: use Graphify knowledge graph for codebase questions
├── workflows/
│   └── graphify.md          Graphify pipeline workflow definition
└── skills/
    ├── plugin.json          Ponytail plugin manifest
    ├── ponytail/            Core lazy-dev skill
    ├── ponytail-audit/      Whole-repo quality audit skill
    ├── ponytail-review/     Per-diff code review skill
    ├── ponytail-debt/       Shortcut debt ledger skill
    ├── ponytail-gain/       Benchmark scoreboard skill
    └── ponytail-help/       Quick reference card skill
```

---

## `graphify-out/`

Auto-generated by the Graphify CLI. Contains the knowledge graph (`graph.json`),
interactive visualisation (`graph.html`), and a plain-language report (`GRAPH_REPORT.md`).

Run `graphify update .` after adding significant source code to keep it current.

---

## Design tokens

All CIVORA design values (colours, radii, typography) are defined as CSS custom properties
in `frontend/src/index.css` and are available to every component via `var(--token-name)`.
Tailwind utility classes can be used alongside them.

| Token | Value | Purpose |
|---|---|---|
| `--color-primary` | `#0f2d5e` | Deep navy — headers, primary actions |
| `--color-secondary` | `#0d9488` | Teal — accents, links |
| `--color-bg` | `#f4f6f9` | Page background |
| `--color-surface` | `#ffffff` | Cards and panels |
| `--color-success` | `#16a34a` | Success states |
| `--color-warning` | `#d97706` | Warning states |
| `--color-error` | `#dc2626` | Error states |

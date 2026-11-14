# CIVORA

**Municipal Management Platform** — B.Tech Computer Engineering Final Year Project

CIVORA is a web-based municipal management platform built with Django (REST API backend) and React (frontend). It is designed to manage civic infrastructure, services, and operations.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS v4 |
| Routing | React Router DOM |
| HTTP Client | Axios |
| Icons | Lucide React |
| Backend | Python 3.13, Django 5.2, Django REST Framework |
| CORS | django-cors-headers |
| Environment | python-dotenv |
| Database | SQLite (dev) → PostgreSQL (production) |
| Version Control | Git |

---

## Folder Structure

```
CIVORA/
├── frontend/          React + Vite application
├── backend/           Django REST API
├── docs/              Project documentation
├── .agents/           Ponytail and Graphify agent skills
├── graphify-out/      Graphify knowledge graph output
├── AGENTS.md          Ponytail coding rules (applies to all agents)
├── .gitignore
└── README.md
```

See [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md) for a detailed breakdown.

---

## Frontend

### Install

```bash
cd frontend
npm install
```

### Configure environment

Copy `.env.example` to `.env` and set the backend URL:

```bash
cp .env.example .env
```

```
VITE_API_BASE_URL=http://localhost:8000
```

### Run

```bash
npm run dev
```

The development server starts at **http://localhost:5173**

---

## Backend

### Create virtual environment

```bash
cd backend
python -m venv .venv
```

### Activate virtual environment

**Windows:**
```bash
.venv\Scripts\activate
```

**macOS / Linux:**
```bash
source .venv/bin/activate
```

### Install dependencies

```bash
pip install -r requirements.txt
```

### Configure environment

Copy `.env.example` to `.env` and fill in values:

```bash
cp .env.example .env
```

### Run migrations

```bash
python manage.py migrate
```

### Start development server

```bash
python manage.py runserver
```

The API server starts at **http://localhost:8000**

---

## API

### Health Check

```
GET /api/health/
```

Response:

```json
{
  "status": "success",
  "message": "CIVORA backend is running"
}
```

---

## Environment Variables

Both `.env` files are Git-ignored. Only `.env.example` files are committed. Never put real secrets into `.env.example`.

---

## Development Status

| Part | Description | Status |
|---|---|---|
| Part 1 | Project foundation and initial setup | ✅ Complete |

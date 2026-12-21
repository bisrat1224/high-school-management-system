# High School Management System

Full-stack project organized into separated `frontend` and `backend` workspaces.

## Local Setup

Requirements: Node.js 22.9 or newer and npm.

Configure and run the backend:

```bash
cd backend
cp .env.example .env
npm install
npm run start:dev
```

The backend reads `PORT` from `backend/.env` and defaults to `3000`. To build it, run `npm run build`; to run the build, use `npm run start:prod`.

Run the frontend in a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Or use `npm start` to start the same Vite development server. The frontend is a React + TypeScript application.

To create a production build:

```bash
npm run build
```

The frontend currently uses a local demo persona selector until authentication is connected to the backend.

## Structure

- `frontend/` — Client application (`src/`, `public/`, `tests/`, `.env`, `package.json`)
- `backend/` — Node.js / TypeScript server (`src/`, `tests/`, `.env`, `package.json`)
- `docs/` — Project documentation
- `scripts/` — Automation and utility scripts

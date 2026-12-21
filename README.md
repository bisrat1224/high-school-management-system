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

The frontend is a React + TypeScript + Vite application (**Owlrn**) connected directly to the NestJS backend via cookie sessions (`credentials: "include"`). Copy `frontend/.env.example` to `frontend/.env` if you need to override `VITE_API_URL` (defaults to `http://<hostname>:3000`).

To run migrations and seed demo accounts (password defaults to `HsmsDemo1!`):

```bash
cd backend
npm run build
npm run typeorm -- migration:run -d dist/config/data-source.js
npm run seed
```

To run tests:

```bash
cd frontend && npm test
cd backend && npm run lint && npm test && npm run test:e2e
```

## Structure

- `frontend/` — Client application (`src/`, `public/`, `tests/`, `.env`, `package.json`)
- `backend/` — Node.js / TypeScript server (`src/`, `tests/`, `.env`, `package.json`)
- `docs/` — Project documentation
- `scripts/` — Automation and utility scripts

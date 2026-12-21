# Exora

Exora is a role-based online exam app with a React and Vite frontend, a Spring Boot backend, and a PostgreSQL database.

## Current features

- Students can register and sign in.
- Administrators can create teacher accounts.
- Teachers can create exams, set a duration and an attempt limit, add questions, and publish exams.
- Students can view published exams, start or resume an attempt, save answers, and submit.
- The backend enforces each exam’s timer and attempt limit.

## Planned features

- Assigning exams to specific classes or students.
- Automated grading of descriptive answers.

## Requirements

- Java 21 or newer
- Node.js `^20.19.0` or `>=22.12.0`, plus npm
- PostgreSQL

## Backend configuration

Configure these environment variables before starting the backend:

| Variable | Purpose |
| --- | --- |
| `EXORA_JDBC_URL` | PostgreSQL connection URL |
| `EXORA_DB_USER` | PostgreSQL username |
| `EXORA_DB_PASSWORD` | PostgreSQL password |
| `EXORA_ADMIN_EMAIL` | Optional email for creating the initial administrator |
| `EXORA_ADMIN_PASSWORD` | Optional password for creating the initial administrator |
| `EXORA_ADMIN_NAME` | Optional name for the initial administrator |
| `EXORA_FRONTEND_ORIGIN` | Optional frontend origin for CORS; defaults to `http://127.0.0.1:5173` |
| `EXORA_DEV_USERNAME` | Optional development account username; defaults to `exora-dev` |
| `EXORA_DEV_PASSWORD` | Password for the development account |
| `GEMINI_API_KEY` | API key for the Gemini integration |

The initial administrator is created when both `EXORA_ADMIN_EMAIL` and `EXORA_ADMIN_PASSWORD` are provided. The administrator can then create teacher accounts.

Keep passwords and API keys in environment variables or Codespaces secrets. Do not add secret values to this file or commit them to Git.

## Run the backend

From the repository root:

```bash
cd backend
./mvnw spring-boot:run
```

The backend uses port `8080`. Its health endpoint is `/api/health`.

## Run the frontend

Open a second terminal from the repository root:

```bash
cd frontend
npm install
npm run dev -- --host 0.0.0.0
```

Open the frontend address shown by Vite. In Codespaces, use the forwarded address shown in the **Ports** panel.

## Run checks

From the `backend` directory:

```bash
./mvnw test
```

From the `frontend` directory:

```bash
npm run build
```
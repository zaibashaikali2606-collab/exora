# Exora

React/Vite frontend and Spring Boot backend for the secure online exam project.

At the moment, the frontend has one sample question and a connection check. The backend has a public health endpoint plus the initial user table and repository. Login, exam delivery, answer saving, and results are not connected yet.

## Requirements

- Java 21 or newer
- Node.js `^20.19.0` or `>=22.12.0`, plus npm
- PostgreSQL for running the backend

## Backend

Set these environment variables before starting the API:

- `EXORA_JDBC_URL`
- `EXORA_DB_USER`
- `EXORA_DB_PASSWORD`

Keep database credentials out of source files and Git. `EXORA_FRONTEND_ORIGIN` defaults to `http://127.0.0.1:5173`. Set it to the exact frontend origin if you use another host or port. In Codespaces, use the browser URLs shown in the Ports panel for both frontend and backend.

Start the API from the repository root:

```bash
cd backend
./mvnw spring-boot:run
```

The health endpoint is `http://127.0.0.1:8080/api/health`. It only confirms that the API responds; it does not check the database.

The existing `./mvnw test` context test skips database and JPA setup, so it does not verify the PostgreSQL connection. The `ddl-auto=update` setting is for early development; use database migrations before production.

The Gemini service visible in your Codespaces work is not on the public `main` branch yet. Add `GEMINI_API_KEY` as a Codespaces secret when you bring that code into the branch. Never commit the key.

## Frontend

The frontend reads `VITE_API_BASE_URL`. In local Vite development it defaults to `http://127.0.0.1:8080`. For Codespaces or deployment, set it to the backend URL that the browser can reach. The starter value is in `frontend/.env.example`; copy it to `frontend/.env.local` to override it. `.env.local` is ignored by Git.

Start the frontend in a second terminal:

```bash
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

For a local run, use `http://127.0.0.1:5173` in the browser. `localhost` and `127.0.0.1` count as different origins, so update `EXORA_FRONTEND_ORIGIN` if you use `localhost` instead. Restart a dev server after changing its environment variables.

`neon.ts` is configuration for the optional Neon CLI; the Spring Boot app connects to PostgreSQL through the JDBC settings above.

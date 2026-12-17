# Learning Notes 04 — PostgreSQL and Prisma Connection

**Project:** SecureTrack  
**Milestone:** Local PostgreSQL container and Prisma 7 connection  
**Status:** Runtime database connection confirmed by the developer on 2026-12-18.

## 1. What we implemented

- Started PostgreSQL 17 using Docker Compose.
- Exposed PostgreSQL on host port `5433`, mapped to container port `5432`.
- Used a named Docker volume (`securetrack_data`) for persistent database storage.
- Configured the local `DATABASE_URL` to connect to `securetrack_db`.
- Initialized Prisma 7 with the PostgreSQL provider and a generated client output directory inside `src/generated/prisma`.
- Configured the Prisma PostgreSQL driver adapter (`@prisma/adapter-pg`) and a reusable Prisma Client instance.
- Added an explicit database connection during application startup.

The developer ran `npm run dev` and observed:

```text
◇ injected env (3) from .env
PostgreSQL connected successfully!
SecureTrack server running in development mode on port 5000
```

This confirms that the application loaded its environment, established a PostgreSQL connection through Prisma, and started the Express server. It does **not** by itself confirm that TypeScript production compilation, migrations, application queries, or the health endpoint have been tested.

## 2. Architecture and request/startup flow

```text
Application startup
       |
       v
src/server.ts
       |
       v
startServer()
       |
       v
connectDatabase()
       |
       v
Prisma Client + PrismaPg adapter
       |
       v
PostgreSQL driver (pg)
       |
       v
Docker PostgreSQL container
       |
       v
securetrack_db
       |
       v
Express starts listening on port 5000
```

The database connection is established before Express begins accepting requests. If the initial connection fails, startup exits rather than starting an API that cannot use its required database.

## 3. Important configuration concepts

### Docker port mapping

The Compose mapping is:

```yaml
ports:
  - "5433:5432"
```

The format is `HOST_PORT:CONTAINER_PORT`. The backend runs on the Windows host and connects to `localhost:5433`. PostgreSQL listens on port `5432) inside the container.

### DATABASE_URL

Local development connection string:

```text
postgresql://securetrack:<local-password>@localhost:5433/securetrack_db
```

The password shown in the local development setup is not suitable for production. Keep real credentials out of Git and logs.

### Prisma 7 configuration

- `prisma/schema.prisma` declares the PostgreSQL provider and Prisma Client generator.
- `prisma7.config.ts` points to the schema and migrations directory and reads `DATABASE_URL`.
- The generated client is imported from the configured generated output path.
- `PrismaPg` adapts the PostgreSQL `pg` driver for Prisma Client.

### TypeScript rootDir issue

The generated Prisma client was initially outside `src`, while TypeScript had `rootDir: "./src"`. TypeScript then reported TS6059 because an imported source file was outside the configured root directory. The chosen project layout puts generated client code under `src/generated/prisma`, allowing the application and generated TypeScript source to remain under the same root.

## 4. Commands used

```powershell
docker compose up -d
docker compose ps
docker exec securetrack-postgres pg_isready -U securetrack -d securetrack_db
npx prisma generate
npm run dev
```

Useful additional commands:

```powershell
docker compose logs postgres
docker compose stop
docker compose start
npx prisma validate
npm run typecheck
npm run build
```

## 5. Interview questions and answers

### Basic

**Q1. What is Prisma ORM?**  
Prisma is an ORM that provides a generated, type-safe API for working with a database from application code.

**Q2. What is Prisma Client?**  
It is the generated client API based on the Prisma schema. Application code uses it to query and modify database records.

**Q3. What is a Docker volume?**  
A volume is persistent storage managed by Docker. It lets database files survive container replacement, although it is not a substitute for backups.

**Q4. Explain the port mapping `5433:5432`.**  
Host port 5433 forwards to container port 5432. A backend running on the host connects to `localhost:5433`, while PostgreSQL listens on 5432 inside the container.

### Intermediate

**Q5. Why use a PostgreSQL adapter with Prisma 7?**  
The adapter connects Prisma Client to the underlying PostgreSQL driver. In this project, `PrismaPg` uses the `pg` driver.

**Q6. Why reuse a Prisma Client instance instead of creating one per request?**  
Creating clients repeatedly can create unnecessary connection pools and consume database connections. A shared client per application process avoids that overhead.

**Q7. What is connection pooling?**  
Connection pooling manages a reusable set of database connections, reducing the cost of opening a new connection for every operation and helping control concurrent database connections.

**Q8. Why connect to PostgreSQL before starting the HTTP server?**  
The database is a critical dependency for this API. Connecting first prevents the application from accepting requests when its initial database connection is unavailable.

### Advanced / scenario-based

**Q9. What happens if PostgreSQL becomes unavailable after the server has started?**  
Database operations can fail even though the HTTP server is still running. The application needs request-level error handling, useful logging, health/readiness monitoring, and a recovery strategy. Initial startup success does not guarantee future database availability.

**Q10. Does a Docker volume guarantee database safety?**  
No. It protects data from ordinary container replacement, but not from disk failure, accidental volume deletion, corruption, or every operational incident. Production needs tested backups and restore procedures.

**Q11. Why is a successful startup log not proof that the whole database feature works?**  
It proves the initial connection succeeded. We still need schema migrations, model-level CRUD queries, error-path tests, and verification of application endpoints.

## 6. Errors encountered and resolution

**TS6059 — imported Prisma client outside rootDir**

- Cause: generated client was outside TypeScript's configured `rootDir`.
- Resolution: configure Prisma generator output under `src/generated/prisma` and keep `rootDir: "./src"`.
- Learning: TypeScript's root directory affects the source-file boundary and emitted directory structure.

## 7. Current verified status

- Docker PostgreSQL container started and reported healthy.
- `pg_isready` reported that PostgreSQL was accepting connections.
- Developer confirmed the Prisma-backed startup log: “PostgreSQL connected successfully!”
- Express reported listening on port 5000.

Not yet verified in this milestone:
- `npm run typecheck` after the final Prisma integration changes.
- `npm run build` after the final Prisma integration changes.
- A real Prisma model query.
- Initial schema migration and database tables.
- Health endpoint response in a browser or HTTP client.

## 8. Next milestone

Define the first SecureTrack database models, validate the Prisma schema, create and apply the first migration, and run a real database query. Keep the first schema increment focused on authentication and workspace ownership/membership, then expand to websites, repositories, scans, jobs, findings, and occurrences.

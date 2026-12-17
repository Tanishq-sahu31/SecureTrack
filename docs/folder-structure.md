# Planned repository structure

**Status:** Draft for review  
**Scope:** A practical monorepo layout for the first SecureTrack release. This is a plan, not a claim that these directories or features already exist.

## Top-level layout

```text
SecureTrack/
├── frontend/                 # React + TypeScript client
├── backend/                  # Node.js + Express API and worker code
│   ├── prisma/               # Prisma schema, migrations and seed data
│   ├── src/
│   │   ├── config/           # Validated environment configuration
│   │   ├── common/            # Shared errors, logging and small utilities
│   │   ├── middleware/        # Authentication, validation and request context
│   │   ├── modules/           # Feature-oriented application modules
│   │   ├── infrastructure/   # Database, queue and storage adapters
│   │   ├── workers/           # Background job entry point and handlers
│   │   ├── app.ts             # Express app composition
│   │   └── server.ts          # API process startup and shutdown
│   └── tests/                 # Backend unit, integration and API tests
├── ai-service/                # Later: isolated Python/FastAPI AI service
├── infrastructure/            # Deployment assets: Docker, Terraform, etc.
├── docs/                      # Product, architecture and decision notes
├── scripts/                   # Repeatable local development/maintenance scripts
├── .env.example               # Safe variable names and placeholder values
├── .gitignore
└── README.md
```

The first implementation effort is the backend. The frontend and AI service folders are part of the intended product layout, but we will create them when implementation actually starts. We will not add empty placeholder files just to make the tree look complete.

## Backend feature modules

Use vertical, feature-oriented modules. A module owns the rules and operations for one product area.

```text
backend/src/modules/
├── auth/
├── users/
├── workspaces/
├── assets/
├── scans/
├── findings/
├── reports/
└── integrations/
```

A module should contain only the pieces it needs. A typical module may look like:

```text
workspaces/
├── workspace.routes.ts
├── workspace.controller.ts
├── workspace.service.ts
├── workspace.repository.ts
├── workspace.schemas.ts
└── workspace.types.ts
```

We will not create every file automatically for every module. For a small feature, fewer files are clearer than an empty controller/service/repository stack.

## Request flow

```text
HTTP request
    |
    v
Route -> Middleware -> Controller -> Service -> Repository -> PostgreSQL
                              |
                              v
                         HTTP response
```

- **Routes** map URLs and HTTP methods to handlers.
- **Middleware** handles cross-cutting concerns such as authentication, request validation and request IDs.
- **Controllers** translate HTTP input/output. They should not contain business rules.
- **Services** enforce product rules and coordinate work.
- **Repositories** encapsulate database queries where doing so improves clarity or reuse. They are not mandatory wrappers around every Prisma call.
- **Prisma** provides database access; PostgreSQL remains the source of truth.

## Background worker flow

The API and worker are separate processes, even though they initially share one backend codebase.

```text
API service
   |
   | persist scan + outbox event
   v
PostgreSQL ----> outbox dispatcher ----> Redis / BullMQ
                                           |
                                           v
                                      Worker process
                                           |
                                           v
                                      Job handler
                                           |
                                           v
                                    Scanner adapter
                                           |
                                           v
                                  Result normalisation
                                           |
                                           v
                              Finding service / PostgreSQL
```

Worker handlers should call application services rather than reaching into HTTP controllers. Scanner adapters isolate tool-specific command execution and output parsing. Scanner execution must later run with restricted permissions and network access; a folder boundary alone is not a security sandbox.

## Runtime infrastructure versus deployment infrastructure

These two locations have different jobs:

- `backend/src/infrastructure/` contains code adapters used by the application, such as Prisma client setup, BullMQ connection setup and object-storage access.
- Root `infrastructure/` contains deployment and operations configuration, such as Docker files, Terraform modules and monitoring configuration.

Keeping these separate avoids mixing application code with cloud/deployment files.

## Tests

Organise tests by what they verify:

- **Unit:** business rules in services and pure utilities.
- **Integration:** database constraints, repositories, queue adapters and scanner adapters.
- **API/e2e:** real HTTP flows, authentication and workspace access boundaries.

Use fixtures for scanner output so tests do not need to run every external scanner. Include negative tests, especially attempts to access another workspace's records.

## Environment configuration

- Commit `.env.example` with variable names and safe placeholder values only.
- Never commit `.env`, API keys, database passwords, signing secrets or GitHub tokens.
- Validate required environment variables at process startup so configuration errors fail early.
- Keep API and worker configuration explicit; share only the settings they genuinely need.
- Production secrets should come from the deployment environment or a secrets manager, not source control.

## Structure decisions we are deliberately postponing

- Splitting the modular monolith into microservices.
- A package/workspace monorepo tool unless dependency sharing makes it worthwhile.
- Multiple scanner-specific services before we have measured isolation requirements.
- A detailed AI service structure before the core scan-to-finding workflow works.
- Kubernetes and Terraform module layouts before the first deployment target is chosen.

## Review checklist

- [ ] Confirm module boundaries against the first API endpoints.
- [ ] Confirm API and worker can start independently.
- [ ] Confirm tests can run without external scanner binaries.
- [ ] Confirm secrets are excluded from Git.
- [ ] Create directories alongside the first real implementation, not all at once.

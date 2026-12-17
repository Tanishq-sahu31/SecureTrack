# System architecture

**Status:** Draft  
**Current direction:** Modular monolith API, separate workers, separate AI service

## 1. Why this shape

The project needs a clear separation between short API requests and long-running security scans. It does not need a network boundary between every business module on day one.

The core API will therefore be a modular monolith: authentication, workspaces, assets, scans, findings and reports live in one Express application, with explicit module boundaries. Scan workers run as a separate process. The AI service is a separate Python application and can be introduced after the scanning workflow is stable.

This keeps local development and debugging manageable while leaving room to scale workers independently.

## 2. Logical component view

```text
                    Browser
                       |
                       v
               React / TypeScript
                       |
                       v
                Nginx (deployment)
                       |
                       v
                 Express API
          +------------+-------------+
          |            |             |
          v            v             v
        Auth       Workspaces       Assets
                       |             |
                       +------ Scan API
                                  |
                                  v
                             Prisma ORM
                                  |
                                  v
                              PostgreSQL
                                  |
                       durable scan dispatch
                         (outbox / relay)
                                  |
                                  v
                           Redis + BullMQ
                                  |
                                  v
                            Scan worker
                                  |
                     +------------+-----------+
                     |            |           |
                     v            v           v
                  Semgrep     Gitleaks      Trivy
                                  |
                             OWASP ZAP
                                  |
                                  v
                         Result normalizer
                                  |
                                  v
                         Finding management
                                  |
                                  v
                              PostgreSQL

       Later phase: Express API -> FastAPI -> retrieval -> Qdrant / LLM
       Reports: report worker -> object storage; metadata -> PostgreSQL
```

Redis is the backing store for BullMQ jobs; it does not execute scanner processes. PostgreSQL remains the durable source of truth for users, assets, scan records and findings.

## 3. Runtime responsibilities

### Frontend
React provides the user-facing pages and calls versioned REST endpoints. API calls live in service modules rather than being scattered across components. The frontend may receive authorised scan progress through Socket.IO, but it is not trusted to enforce permissions.

### Express API
The API authenticates requests, checks workspace membership and role permissions, validates inputs and coordinates business operations. It creates scan records and dispatches work; it does not run scanner binaries in request handlers.

### PostgreSQL and Prisma
PostgreSQL stores persistent product data. Prisma provides schema migrations and application queries. Every workspace-owned query must be scoped by an authorised workspace or an asset whose workspace membership has been checked.

### Redis and BullMQ
BullMQ manages asynchronous work such as scan jobs and report generation. Redis is not the permanent record of a scan. The database stores scan/job status so the application can recover and explain what happened.

### Workers and scanner containers
Workers claim queued work and launch the appropriate scanner in a constrained environment. Scanner output is collected and normalised before it is written to finding records. Scanner containers must not receive broad host mounts, unrestricted credentials or unrestricted network access.

### AI service (later phase)
FastAPI exposes a narrow internal API for AI-assisted explanations. It should receive only finding context and documentation the caller is authorised to use. Qdrant stores document embeddings and metadata. External model use requires an explicit data-handling decision.

### Object storage
Generated PDFs and other report files are kept outside the relational database. PostgreSQL stores the object key, format, owner workspace and report metadata. A download request must re-check access before issuing a short-lived download link or streaming the file.

## 4. Scan request and execution flow

1. The frontend sends a scan request to the API.
2. Authentication middleware validates the session.
3. Authorisation checks that the user can scan the asset in its workspace.
4. Target policy checks that the website is verified and the destination is allowed. Repository access is checked against the connected GitHub installation or token.
5. The API writes the scan and scanner-job records to PostgreSQL.
6. A reliable dispatcher publishes the jobs to BullMQ. An outbox record in the same database transaction is the preferred way to avoid losing a job between database commit and queue publication.
7. A worker claims a job and starts the scanner with a timeout and resource limits.
8. The scanner writes machine-readable output.
9. The normalizer maps scanner-specific fields into a common finding shape.
10. Finding management computes a stable fingerprint, updates or creates the canonical finding, and adds an occurrence for this scan.
11. The scan and job statuses are updated in PostgreSQL.
12. An authorised progress event is emitted to the frontend. The UI can always fall back to polling the API.

## 5. Authentication and workspace access

Access tokens identify the authenticated user. Refresh tokens are rotated and revocable. For browser use, the refresh token should be held in a Secure, HttpOnly cookie with an appropriate SameSite policy; CSRF protections are required for cookie-authenticated state-changing endpoints.

Workspace membership is checked on every protected operation. A guessed asset, scan, report or finding ID must not allow a user to cross tenant boundaries. Socket.IO rooms must be joined only after the server verifies membership.

## 6. Failure behaviour

| Failure | Expected behaviour |
|---|---|
| API process restarts | Persistent business records remain in PostgreSQL |
| Queue publication fails | Outbox relay retries; scan is not silently lost |
| Worker exits mid-job | Job is recovered or marked failed after stalled-job handling |
| Scanner times out | Terminate the isolated process and record a bounded error |
| Scanner returns invalid output | Keep safe diagnostic metadata; mark processing failure |
| AI service is down | Core scanning and finding management continue |
| Object storage is down | Report remains pending/failed and can be retried |
| Redis is unavailable | Queue-dependent actions fail safely; do not pretend jobs were queued |

Retries must be bounded and idempotent. A retry must not create duplicate occurrences or overwrite a user's remediation status without a defined rule.

## 7. Deployment progression

### Local development
Run PostgreSQL and Redis locally (or in Compose) while the API and worker can be started as separate processes. Add the frontend after API contracts stabilise. Add scanner containers one at a time.

### Containerised environment
Build separate images for frontend, API, worker and AI service. Use private service networks, health checks, persistent database volumes and non-root users where possible. Scanner containers get their own tighter execution policy.

### Cloud deployment
A later AWS deployment can use a load balancer, container compute, managed PostgreSQL, managed Redis, object storage and a container registry. The exact services and cost should be selected when deployment requirements are known. Kubernetes is optional and comes after the Docker deployment is understood and working.

## 8. Scaling boundaries

The API can scale horizontally behind a load balancer when session state is not held only in process memory. Workers can scale separately, subject to scanner resource and target concurrency limits. PostgreSQL remains the source of truth; Redis is used for queueing and selected short-lived coordination, not as a replacement database.

We will add caching, replicas, Kubernetes or more complex distributed patterns only when measurements or a real requirement justify them.

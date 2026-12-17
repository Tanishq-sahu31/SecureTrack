# SecureTrack

SecureTrack is a security workspace for developers and small teams who need one place to manage the security of their websites and source-code repositories.

The idea is straightforward: connect assets you own or are authorised to assess, run the appropriate security checks, bring the results into a consistent format, and keep track of what needs attention.

The project is being built in stages, with an emphasis on backend engineering, application security, asynchronous processing and deployment. Features described in the documentation are plans until they are implemented and tested.

## What we're building

- **Accounts and workspaces** — organise assets and collaborate with teammates.
- **Asset management** — manage websites and GitHub repositories in a workspace.
- **Authorised security checks** — integrate OWASP ZAP, Semgrep, Gitleaks and Trivy in controlled execution environments.
- **Finding management** — collect, normalise and track vulnerabilities across scans.
- **Reports and assistance** — make scan results easier to understand and share, with AI-assisted explanations planned for a later phase.

## Planned technical direction

| Area | Choice |
|---|---|
| Frontend | React, TypeScript, Tailwind CSS |
| API | Node.js, Express |
| Data | PostgreSQL, Prisma |
| Background work | Redis, BullMQ |
| Real-time updates | Socket.IO |
| AI service (later phase) | Python, FastAPI, Qdrant |
| Local environment | Docker Compose |
| Delivery and operations (later phases) | Jenkins, AWS, Terraform, Kubernetes, Prometheus, Grafana, Loki |

The backend is planned as a modular monolith. Scan workers and the AI service will run separately so long-running work does not block API requests.

## Project status

This repository is in the planning and architecture stage. The first milestone is to agree on requirements, system boundaries, data relationships, API contracts and the security model before building the application.

See [docs/README.md](docs/README.md) for the documentation map and current status.

## Safety and intended use

SecureTrack is intended for assets that the user owns or has explicit permission to assess. Website scanning will require ownership verification and safeguards against requests to private, loopback, link-local and cloud metadata addresses. Scanner execution will be isolated and resource-limited.

Do not use this project to scan systems without authorisation. A successful domain verification is a technical ownership check, not a substitute for legal permission where that is required.

## Development approach

The project is being built in small, reviewable milestones. A feature is not considered complete just because its code exists: it must also be tested and its documentation updated.

Architecture decisions and trade-offs will be recorded in [docs/decisions/](docs/decisions/).

## License

A license has not been selected yet. Until one is added, all rights are reserved by the repository owner.

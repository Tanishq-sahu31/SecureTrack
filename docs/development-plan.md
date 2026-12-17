# Development plan

**Status:** Draft  
**Working rule:** Ship a small end-to-end slice early, then extend it.

The project vision includes a sizeable toolset. To keep the build manageable, work is ordered around the core user journey rather than around infrastructure or resume keywords.

## Milestones

| Milestone | Main work | Evidence required before marking complete |
|---|---|---|
| 0. Blueprint | Requirements, architecture, data model, API and security review | Documents reviewed and open decisions recorded |
| 1. Repository foundation | Monorepo, ignore rules, scripts, environment examples and linting | Clean install and basic checks run |
| 2. Database foundation | PostgreSQL, Prisma models and migrations | Migration applies; relations and constraints tested |
| 3. Authentication | Register, verify, login, refresh, logout and reset | API tests for success, expiry, replay and rate limits |
| 4. Workspaces | Create/list/update, members and role checks | Cross-workspace access tests pass |
| 5. Assets | Website/repository records and ownership verification | Multiple assets per workspace; unverified website blocked |
| 6. Scan lifecycle | Persist scan and scanner jobs, queue dispatch and status APIs | Scan request is durable and visible after restart |
| 7. First scanner | Integrate one scanner in a restricted environment | A test fixture produces normalised findings |
| 8. Remaining scanners | Add Gitleaks, Trivy and ZAP one at a time | Each integration has fixture and failure tests |
| 9. Finding management | Fingerprints, occurrences, status and history | Re-scan correlates findings without losing occurrences |
| 10. Frontend | Auth, workspaces, assets, scans and findings | Main user journey works against the API |
| 11. Reports | PDF worker, object storage and authorised downloads | Generated report is retrievable only by allowed users |
| 12. AI/RAG | Approved docs, retrieval, citations and evaluation | Answers cite retrieved sources; tenant checks tested |
| 13. Docker and CI | Compose, tests, static checks and image builds | Reproducible local start and passing pipeline |
| 14. Deployment | Affordable cloud environment and release process | Documented deploy, rollback and backup steps |
| 15. Operations | Metrics, logs, alerts and performance/security tests | Dashboards and test results demonstrate actual behaviour |

## Suggested implementation order

1. Finalise the data model and API boundaries.
2. Set up the backend and database.
3. Implement authentication and workspace isolation.
4. Add assets and website verification.
5. Build scan records and reliable queue dispatch.
6. Get one scanner working end to end.
7. Add result normalisation and finding history.
8. Build the frontend around real APIs.
9. Add the remaining scanners and reports.
10. Add AI/RAG and advanced infrastructure after the core is stable.

The frontend can be developed alongside backend modules once the relevant API contract is agreed. The initial implementation focus is backend-first; avoid spending time polishing UI before the core workflow is working.

## Definition of done

A milestone is complete only when:
- The code is integrated into the repository.
- The relevant tests pass.
- The expected behaviour has been exercised locally.
- Failure cases are handled.
- Security-sensitive paths have been reviewed.
- Documentation matches the implementation.
- The progress tracker is updated.

A planned feature is not marked implemented. An implemented feature is not marked verified until its checks pass.

## Progress tracking

| Area | Status |
|---|---|
| Requirements | Drafted |
| System architecture | Drafted |
| Database design | Drafted for review |
| Folder structure | Drafted for review |
| API specification | Pending |
| Security design | Drafted |
| Repository foundation | Pending |
| Backend implementation | Pending |
| Frontend implementation | Pending |
| Scanner integrations | Pending |
| AI/RAG | Pending |
| Docker and CI/CD | Pending |
| Cloud deployment | Pending |
| Monitoring and testing | Pending |

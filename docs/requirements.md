# Requirements

**Status:** Draft  
**Scope:** Initial product requirements for SecureTrack

## 1. The problem we're trying to solve

A team may look after several websites and repositories. Security results then arrive from different tools, in different formats, and at different points in time. It becomes harder to answer basic questions: What is affected? Is this finding new? Has somebody fixed it? Did the next scan confirm the fix?

SecureTrack aims to put those assets, scan runs and findings in one workspace so developers can follow an issue from detection through remediation.

## 2. Intended users

The first version should work for both an individual developer and a small team.

- An individual can create a workspace and manage their own assets.
- A team can invite members and give them different levels of access.
- A user may belong to more than one workspace.
- A workspace may contain multiple websites and repositories.

A workspace is the tenant boundary for application data. Membership in one workspace must not grant access to another.

## 3. Functional requirements

### Accounts and sessions
Users should be able to register, verify an email address, sign in, sign out, refresh a session, reset a forgotten password and update their profile. Passwords must be stored as hashes. Refresh credentials must be revocable and stored in a form that does not expose the raw token. Login, OTP and password-reset attempts need rate limits and expiry rules.

Email verification confirms access to an inbox; it does not establish a person's real-world identity.

### Workspaces and membership
Users should be able to create and view workspaces, update workspace details, invite members, remove members and assign roles. Initial roles: `OWNER`, `ADMIN`, `DEVELOPER`, `VIEWER`.

The API must enforce permissions. Hiding a button in the frontend is not access control. Owner transfer, last-owner protection and workspace deletion rules need to be defined before those operations are exposed.

### Assets
A workspace can contain websites and GitHub repositories. Asset records should track their workspace, display name, description, creation time and type-specific metadata.

### Website verification and scan safety
Before a website can be scanned, the user must prove control using a DNS TXT record or an HTTP verification file. Verification tokens must be random, expire and be stored as hashes.

Target validation must account for DNS resolution, redirects, IP address ranges and DNS rebinding. The scanning network must also enforce egress restrictions; application checks alone are not enough to protect internal services and cloud metadata endpoints.

Only verified and authorised targets should be eligible for scanning. The first scanning mode should be conservative. More intrusive active testing must require separate, explicit authorisation and controls.

### GitHub repositories
Users should be able to connect a GitHub identity or installation, choose repositories and branches, and request scans. Use the least permissions needed. Do not store access tokens in plaintext. The exact integration model (GitHub App or OAuth) will be selected during integration design.

### Scans and scanner jobs
A scan represents one user-requested assessment of an asset. It can contain several scanner jobs.

Lifecycle: `PENDING -> QUEUED -> RUNNING -> COMPLETED`. Other terminal states are `FAILED` and `CANCELLED`.

Each scanner job needs its own state, attempt count, timestamps and safe error details. Users should be able to view scan history, inspect progress, cancel eligible work and retry failed work where safe.

Long-running scans must not run inside an HTTP request handler. The API should persist the request and dispatch background work.

### Scanner integrations
The planned scanner set is:

| Scanner | Initial purpose |
|---|---|
| Semgrep | Static checks against repository source code |
| Gitleaks | Detect likely secrets in repository content |
| Trivy | Dependency, filesystem and container-related checks |
| OWASP ZAP | Web application checks, starting with a passive baseline |

Each tool should execute in a controlled environment with timeouts, CPU/memory limits, restricted permissions and controlled filesystem/network access. The API process must not execute untrusted repository content.

### Findings
Findings should have a stable identity for an asset so repeated scans can update the same issue rather than create a new copy every time.

A finding should record its title, description, severity, category, affected asset, source scanner, remediation guidance, first and last detected times, and workflow status.

Severity values: `CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `INFORMATIONAL`.

Workflow statuses: `OPEN`, `IN_PROGRESS`, `FIXED`, `ACCEPTED_RISK`, `FALSE_POSITIVE`.

Individual detections should be retained as occurrences linked to scan and scanner-job records. This preserves evidence and history even as the canonical finding changes.

### Reports
Users should be able to create and download PDF summaries, including scan details, severity distribution and remediation progress. Report metadata belongs in PostgreSQL; generated files belong in object storage. Downloads must enforce workspace access.

### AI-assisted explanations (later phase)
A separate service may retrieve approved security documentation and generate explanations with citations. It can help explain root cause, impact and remediation options.

AI output is advisory. It must not silently change finding status, modify a repository or deploy code. Retrieval of private scan data must happen only after the same workspace access checks used by the normal API. Confidential source code must not be sent to an external model without explicit authorisation.

## 4. Operational requirements

- **Security:** authentication, workspace authorisation, SSRF protection, secret handling and scanner isolation.
- **Reliability:** persistent scan records, idempotent job handling, bounded retries and graceful shutdown.
- **Performance:** indexed queries, connection pooling and bounded worker concurrency.
- **Maintainability:** clear module boundaries, migrations, tests and decision records.
- **Observability:** structured logs, health checks and basic service/worker metrics.

We will measure performance rather than claim a user count or production capacity without evidence.

## 5. MVP boundary

The first usable milestone should cover accounts, workspaces, assets, website verification, scan dispatch, at least one working scanner, normalised findings and scan history.

The remaining scanners, richer dashboards, PDF reporting and AI assistant can be added in follow-up milestones. Docker-based local development comes after the core services can run and be tested independently. Cloud deployment, Terraform and Kubernetes are later operational steps, not prerequisites for proving the product workflow.

This ordering gives us an end-to-end result early and avoids spending the whole project wiring infrastructure around features that have not yet been validated.

## 6. Acceptance criteria for the first usable workflow

1. A user can register and sign in securely.
2. The user can create a workspace.
3. The workspace can hold multiple assets.
4. An unverified website cannot be scanned.
5. A scan request is persisted and queued.
6. A worker runs the selected scanner outside the API process.
7. Scanner output is converted into the common finding format.
8. Findings and scan history are visible only to authorised workspace members.
9. Re-running a scan does not blindly duplicate the same finding.
10. Automated tests cover key access-control and scan-lifecycle cases.

## 7. Open product decisions

- Email delivery provider and development mail strategy.
- GitHub App versus OAuth.
- Exact scan profiles and concurrency limits.
- Finding fingerprint rules per scanner.
- Data and report retention periods.
- Workspace deletion, ownership transfer and recovery policy.
- LLM provider and whether inference is local or external.
- Object-storage provider for local development and deployment.

These are recorded rather than guessed now.

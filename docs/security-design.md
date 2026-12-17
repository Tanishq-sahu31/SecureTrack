# Security design

**Status:** Draft  
**Focus:** Protect SecureTrack itself and keep scanning within authorised boundaries.

## 1. Security objectives

SecureTrack handles account credentials, repository access, website targets and vulnerability evidence. A compromise could expose private source code, security findings or access to a user's systems. Controls therefore need to cover both the application and the scanning infrastructure.

The main objectives are to keep workspace data isolated, protect account and integration credentials, scan only authorised targets, prevent scanners from reaching internal infrastructure, run untrusted repository content in constrained environments and preserve an audit trail for sensitive actions.

## 2. Assets to protect

| Asset | Examples |
|---|---|
| Account data | Email, password hash, sessions |
| Workspace data | Members, roles, assets |
| Integration credentials | GitHub tokens or installation credentials |
| Target configuration | Domains, branches, scan profiles |
| Scan evidence | Findings, logs, scanner output |
| Reports | Generated PDF files |
| Infrastructure | Database, Redis, worker hosts, object storage |
| AI context | Retrieved documents and authorised finding details |

## 3. Trust boundaries and entry points

The browser is untrusted. Submitted IDs, URLs, filenames and configuration values require server-side validation.

Important boundaries:
1. Browser to Nginx/API.
2. API to PostgreSQL and Redis.
3. API/worker to GitHub.
4. Worker to scanner container.
5. Scanner network to external targets.
6. API to object storage.
7. API to AI service and model provider.

The worker/scanner boundary deserves special attention: a repository may contain malicious files, and a scanner may parse attacker-controlled input.

## 4. Main threats and controls

| Threat | Example | Planned controls |
|---|---|---|
| Broken access control / IDOR | User guesses another workspace's asset ID | Check membership and role on every operation; test cross-tenant cases |
| SSRF | User submits a URL resolving to a private address | URL policy, DNS/IP checks, redirect re-validation and network egress restrictions |
| DNS rebinding | Host resolves publicly during validation and privately during connection | Enforce destination at connection time; controlled egress proxy/network policy |
| Credential exposure | GitHub token appears in logs or database plaintext | Least-privilege permissions, encryption at rest, redaction and rotation |
| Brute force | Repeated password or OTP guesses | Rate limits, attempt caps, expiry and monitoring |
| SQL injection | Untrusted input changes a query | Prisma parameterised queries; avoid unsafe raw SQL |
| XSS | Finding evidence contains HTML/script content | Contextual output encoding and safe rendering; do not render raw HTML |
| CSRF | Attacker triggers cookie-authenticated action | SameSite cookie policy plus CSRF protection for state-changing requests |
| Malicious repository | Scan input attempts to access host files | Isolated container, read-only/minimal mounts, non-root user, resource limits |
| Scanner escape or misuse | Scanner can reach internal network | Network segmentation, egress allow-list and no unrestricted Docker socket |
| Cross-tenant AI retrieval | Prompt retrieves another workspace's finding | Authorise before retrieval; tenant-aware filters; never rely on vector metadata alone |
| Report leakage | Guessable report URL | Authorise every download; short-lived signed URLs if used |

## 5. SSRF and target validation

A website target is not safe merely because it looks like a public URL.

Before a scan:
1. Parse and normalise the URL; allow only intended schemes.
2. Reject credentials in URLs and malformed or ambiguous hostnames.
3. Resolve all A and AAAA records.
4. Reject loopback, private, link-local, multicast, unspecified and reserved destinations, including cloud metadata ranges.
5. Re-check every redirect destination; do not allow a redirect to bypass policy.
6. Defend against DNS rebinding by enforcing the resolved destination at connection time, not only at initial validation.
7. Apply network-level egress controls so a scanner cannot reach internal services even if application validation fails.

DNS TXT and HTTP file verification prove technical control of the domain at verification time. They do not replace explicit permission to conduct a security assessment.

## 6. Scanner isolation baseline

Scanner execution should use a separate container or equivalent sandbox with:
- A non-root user.
- CPU, memory, process and wall-clock limits.
- Read-only root filesystem where feasible.
- A small, explicit set of writable temporary paths.
- No host filesystem mounts beyond required input/output directories.
- No Docker socket.
- No production secrets unless strictly needed.
- Restricted network egress.
- Cleanup of temporary workspaces and artifacts.

Do not execute repository scripts as part of routine static scanning. If a tool needs network access, make that access explicit and limited.

## 7. Identity, sessions and secrets

Passwords are hashed using bcrypt with cost settings selected and benchmarked appropriately. Access tokens are short-lived. Refresh tokens are rotated, hashed at rest and revocable. OTPs and password-reset tokens are random, short-lived, attempt-limited and stored as hashes.

Secrets belong in environment-specific secret management, not source control. Logs must redact credentials, cookies, authorisation headers, verification tokens and sensitive scanner evidence.

## 8. Audit and monitoring

Record sensitive events such as login failures, role changes, member invitations/removals, asset verification, scan initiation/cancellation, credential connection/removal and report downloads.

Audit records should identify the actor, workspace, action, target and timestamp. Avoid copying secrets or unnecessary personal data into the audit log.

## 9. Security verification checklist

Before exposing a workflow, test:
- A user cannot read or modify another workspace's assets, scans, findings or reports.
- Viewer permissions cannot start scans or change finding status.
- An unverified website cannot be scanned.
- Private and loopback destinations are rejected.
- Redirect and DNS-rebinding attempts cannot reach internal destinations.
- Scanner timeouts and resource limits are enforced.
- Tokens and secrets do not appear in logs or error responses.
- AI retrieval cannot cross workspace boundaries.
- Report downloads require current authorisation.

This is a design baseline, not a claim that the application has already passed a security assessment.

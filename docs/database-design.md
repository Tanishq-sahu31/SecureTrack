# Database design

**Status:** Draft for review  
**Database:** PostgreSQL  
**ORM and migrations:** Prisma  
**Primary identifier:** UUID  
**Design goal:** Keep workspace data isolated, preserve scan history, and make repeated scans useful rather than noisy.

This is the proposed relational model for the first SecureTrack build. It is deliberately centred on the main workflow: a user joins a workspace, adds an asset, requests a scan, a worker runs scanner jobs, and the resulting findings can be tracked over time.

The table list may change when we turn this design into a Prisma schema and test the actual queries. A design in this document is not yet an implemented database.

## 1. Modelling decisions

### PostgreSQL is the source of truth

PostgreSQL stores accounts, workspaces, assets, scan state, findings, audit events and report metadata. Redis is used by BullMQ for queue processing; it is not the permanent record of a scan. Report files live in object storage. Vector embeddings belong in Qdrant only when the AI phase is built.

### Workspace is the tenant boundary

A user can belong to several workspaces, and a workspace can have several users. Assets and all records derived from those assets belong to exactly one workspace.

For tenant-owned records, include `workspaceId` and use composite uniqueness/foreign-key constraints where practical. For example, an asset should expose a unique pair `(id, workspaceId)`, and a scan should reference both values. This makes it harder to accidentally attach a record from one workspace to another.

These database constraints complement application authorisation; they do not replace checking membership and role on every API request.

### Keep canonical findings separate from scan evidence

A finding represents an issue we want to track across scans. An occurrence represents one observation of that issue by a particular scanner job.

That separation matters. If the same issue appears in five scans, we want one finding with five observations, not five unrelated cards. It also means we can keep evidence and history when the finding is marked fixed or accepted as risk.

### Use JSONB only for scanner-specific evidence

The fields used for filtering and reporting (severity, status, asset, scanner, timestamps) should be normal columns. Scanner output that differs by tool can be stored as a bounded JSONB evidence object. Do not store unlimited raw logs or full repository contents in a finding row.

## 2. Entity relationship overview

The following diagram shows the main relationships. It omits some token and audit relationships to keep the picture readable.

```mermaid
erDiagram
    USER ||--o{ WORKSPACE_MEMBER : joins
    WORKSPACE ||--o{ WORKSPACE_MEMBER : has
    USER ||--o{ WORKSPACE : creates
    WORKSPACE ||--o{ WORKSPACE_INVITATION : sends
    USER ||--o{ WORKSPACE_INVITATION : invites

    WORKSPACE ||--o{ ASSET : owns
    USER ||--o{ ASSET : adds
    ASSET ||--o{ WEBSITE_VERIFICATION : verifies
    WORKSPACE ||--o{ INTEGRATION_CONNECTION : connects

    WORKSPACE ||--o{ SCAN : owns
    ASSET ||--o{ SCAN : assessed_by
    USER ||--o{ SCAN : requests
    SCAN ||--o{ SCAN_JOB : contains

    WORKSPACE ||--o{ FINDING : tracks
    ASSET ||--o{ FINDING : affects
    FINDING ||--o{ FINDING_OCCURRENCE : observed_as
    SCAN ||--o{ FINDING_OCCURRENCE : produces
    SCAN_JOB ||--o{ FINDING_OCCURRENCE : reports
    FINDING ||--o{ FINDING_STATUS_HISTORY : changes

    WORKSPACE ||--o{ REPORT : owns
    SCAN ||--o{ REPORT : summarises
    WORKSPACE ||--o{ AUDIT_LOG : records
    USER ||--o{ AUDIT_LOG : acts
```

## 3. Tables

Field names below are proposed names. All tables should have a UUID primary key unless a natural composite key is explicitly mentioned. Timestamps should be stored in UTC using PostgreSQL `timestamptz`.

### 3.1 Identity and sessions

#### `users`

| Column | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| email | citext or varchar | Unique, normalised lowercase |
| password_hash | varchar | bcrypt hash; never plaintext |
| display_name | varchar | User-facing name |
| email_verified_at | timestamptz, nullable | Set after verification |
| status | enum | ACTIVE, DISABLED, PENDING |
| created_at | timestamptz | Required |
| updated_at | timestamptz | Required |
| deleted_at | timestamptz, nullable | Optional soft-deactivation marker |

Use a unique index on the normalised email. Decide whether to use PostgreSQL `citext` or normalise email in application code and enforce uniqueness consistently.

#### `refresh_tokens`

| Column | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| user_id | UUID | FK to users |
| token_hash | varchar | Unique hash of the opaque refresh token |
| family_id | UUID | Groups a rotation family |
| expires_at | timestamptz | Required |
| revoked_at | timestamptz, nullable | Set on logout/reuse detection |
| replaced_by_id | UUID, nullable | Self-reference to rotated token |
| created_at | timestamptz | Required |
| user_agent | varchar, nullable | Keep only if useful |
| ip_address | inet, nullable | Apply retention and privacy rules |

Store only a hash of the refresh token. Rotation creates a new row and revokes the old one. Reuse of a revoked token should revoke the token family.

#### `email_verification_tokens` and `password_reset_tokens`

Both tables contain: `id`, `user_id`, `token_hash`, `expires_at`, `consumed_at`, `created_at`. Store token hashes, enforce one-time use in a transaction, and rate-limit issuance and attempts. Expired rows can be cleaned up by a scheduled task.

### 3.2 Workspaces and membership

#### `workspaces`

| Column | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| name | varchar | Workspace display name |
| slug | varchar | Unique workspace handle |
| created_by_id | UUID | FK to users |
| created_at | timestamptz | Required |
| updated_at | timestamptz | Required |
| deleted_at | timestamptz, nullable | Soft-delete marker if policy requires it |

The creator should also receive an OWNER membership row. Do not rely only on `created_by_id` for ongoing permissions.

#### `workspace_members`

| Column | Type | Notes |
|---|---|---|
| workspace_id | UUID | FK to workspaces |
| user_id | UUID | FK to users |
| role | enum | OWNER, ADMIN, DEVELOPER, VIEWER |
| status | enum | ACTIVE, SUSPENDED |
| invited_by_id | UUID, nullable | FK to users |
| joined_at | timestamptz | Required |

Primary key: `(workspace_id, user_id)`. Add indexes for `(user_id, status)` and `(workspace_id, role)`.

The application must prevent removal or demotion of the last active OWNER. Enforce this in a transaction with appropriate locking; a simple pre-check outside the transaction is race-prone.

#### `workspace_invitations`

Fields: `id`, `workspace_id`, `email_normalized`, `role`, `token_hash`, `invited_by_id`, `expires_at`, `accepted_at`, `revoked_at`, `created_at`.

Store a hash of the invitation token. Acceptance must verify the email identity, token expiry, invitation status and workspace policy in one transaction. Do not allow an invitation to grant OWNER by default.

### 3.3 Assets and integrations

#### `assets`

A single table provides a common identity for website and repository assets.

| Column | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| workspace_id | UUID | Tenant owner |
| type | enum | WEBSITE, GITHUB_REPOSITORY |
| name | varchar | Display name |
| description | text, nullable | Optional |
| status | enum | ACTIVE, PAUSED, ARCHIVED |
| website_url | text, nullable | Used for WEBSITE |
| normalized_domain | varchar, nullable | Canonical host for policy checks |
| github_repository_id | varchar, nullable | Provider's stable repository ID |
| github_owner | varchar, nullable | Repository owner/login |
| github_name | varchar, nullable | Repository name |
| default_branch | varchar, nullable | Repository default branch |
| created_by_id | UUID | FK to users |
| created_at | timestamptz | Required |
| updated_at | timestamptz | Required |

Add a unique pair `(id, workspace_id)` for tenant-scoped references. Add indexes on `(workspace_id, type, status)` and a uniqueness rule for a repository provider ID within the intended scope. Add database CHECK constraints in the migration so website-specific fields and repository-specific fields agree with `type`. The exact uniqueness policy for domains (same domain in multiple workspaces versus global duplicate warning) is a product decision; do not silently impose a global unique constraint.

#### `website_verifications`

Fields: `id`, `workspace_id`, `asset_id`, `method` (DNS_TXT or HTTP_FILE), `token_hash`, `challenge_value` or safe challenge metadata, `expires_at`, `verified_at`, `created_by_id`, `created_at`.

Keep the verification challenge separate from the asset. Expire old challenges and retain only the minimum evidence needed to show verification state. The asset should be considered verified only after the verification service has completed its checks.

#### `integration_connections`

Fields: `id`, `workspace_id`, `provider` (initially GITHUB), `external_account_id`, `external_account_name`, `encrypted_credentials`, `credential_key_version`, `scopes`, `expires_at`, `connected_by_id`, `status`, `created_at`, `updated_at`.

Credentials must be encrypted using a managed key or envelope-encryption approach. Never log them or return them through ordinary API responses. Store a key version so credentials can be re-encrypted during key rotation. The exact GitHub App/OAuth model remains open.

### 3.4 Scans and background work

#### `scans`

| Column | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| workspace_id | UUID | Tenant owner |
| asset_id | UUID | Asset being assessed |
| requested_by_id | UUID | User who requested it |
| status | enum | PENDING, QUEUED, RUNNING, COMPLETED, FAILED, CANCELLED |
| profile | enum or varchar | Initial scan profile |
| trigger_type | enum | MANUAL, SCHEDULED, CI |
| started_at | timestamptz, nullable | Worker start |
| completed_at | timestamptz, nullable | Terminal time |
| cancelled_at | timestamptz, nullable | Cancellation time |
| error_code | varchar, nullable | Safe, stable error code |
| created_at | timestamptz | Required |
| updated_at | timestamptz | Required |

Add a composite foreign key from `(asset_id, workspace_id)` to the matching asset pair. This prevents a scan in workspace A from referencing an asset in workspace B.

#### `scan_jobs`

One row per scanner execution within a scan.

Fields: `id`, `workspace_id`, `scan_id`, `scanner` (SEMGREP, GITLEAKS, TRIVY, ZAP), `status`, `attempt_count`, `queue_job_id`, `started_at`, `completed_at`, `duration_ms`, `exit_code`, `error_code`, `created_at`, `updated_at`.

Add a uniqueness rule for the scanner within a scan if the first version runs each scanner only once per scan. If multiple configurations or targets are supported later, include a job key/configuration identifier in that uniqueness rule.

Do not store unbounded stdout/stderr in this table. Store a bounded diagnostic summary or an object-storage reference with access controls.

#### `outbox_events`

Fields: `id`, `aggregate_type`, `aggregate_id`, `event_type`, `payload` (JSONB), `created_at`, `published_at`, `attempt_count`, `last_error`.

The scan and its outbox event are written in the same PostgreSQL transaction. A dispatcher publishes pending events to BullMQ and marks them published. Publishing can happen more than once, so workers must be idempotent. Restrict payload contents to identifiers and required routing data; do not put secrets in queue payloads.

### 3.5 Findings and history

#### `findings`

This is the canonical issue tracked by the product.

| Column | Type | Notes |
|---|---|---|
| id | UUID | Primary key |
| workspace_id | UUID | Tenant owner |
| asset_id | UUID | Affected asset |
| fingerprint | varchar | Stable issue identity |
| title | varchar | Normalised title |
| description | text, nullable | Normalised summary |
| severity | enum | CRITICAL, HIGH, MEDIUM, LOW, INFORMATIONAL |
| category | varchar, nullable | CWE, rule family or category |
| status | enum | OPEN, IN_PROGRESS, FIXED, ACCEPTED_RISK, FALSE_POSITIVE |
| first_seen_at | timestamptz | First observation |
| last_seen_at | timestamptz | Most recent observation |
| resolved_at | timestamptz, nullable | Set when resolved |
| accepted_reason | text, nullable | Required for accepted risk |
| created_at | timestamptz | Required |
| updated_at | timestamptz | Required |

Unique constraint: `(workspace_id, asset_id, fingerprint)`. Also add a composite unique pair `(id, workspace_id)` for tenant-scoped child references.

Fingerprint inputs depend on scanner type. Examples include rule identifier, asset identity, normalised file path and stable location/endpoint information. Avoid including volatile fields such as line numbers alone when they can shift between commits. Fingerprinting needs fixture-based tests before it is treated as stable.

#### `finding_occurrences`

An occurrence records one observation from one scanner job.

Fields: `id`, `workspace_id`, `finding_id`, `scan_id`, `scan_job_id`, `scanner`, `scanner_rule_id`, `location` (JSONB or structured columns), `evidence` (bounded JSONB), `observed_at`, `created_at`.

Use a uniqueness key such as `(scan_job_id, occurrence_fingerprint)` to make ingestion idempotent. The occurrence should reference the same workspace as its finding and scan. Evidence must be size-limited and scrubbed for secrets where practical.

#### `finding_status_history`

Fields: `id`, `workspace_id`, `finding_id`, `changed_by_id`, `old_status`, `new_status`, `reason`, `created_at`.

Write a history row in the same transaction as a user-driven status change. Automated re-detection should not silently erase a user's accepted-risk decision; define explicit transition rules in the finding service.

### 3.6 Reports and audit

#### `reports`

Fields: `id`, `workspace_id`, `scan_id`, `requested_by_id`, `status` (PENDING, GENERATING, READY, FAILED), `object_key`, `file_name`, `content_type`, `file_size_bytes`, `error_code`, `created_at`, `completed_at`.

Store the PDF in object storage and only its metadata/key here. Authorise every download. Object keys should be unguessable, but obscurity is not access control.

#### `audit_logs`

Fields: `id`, `workspace_id` (nullable for account-level events), `actor_user_id` (nullable for system events), `action`, `resource_type`, `resource_id`, `metadata` (small JSONB), `ip_address`, `created_at`.

Audit records should be append-only from the application perspective. Do not put passwords, tokens, cookies or full scanner evidence in audit metadata. Define retention and access rules before production use.

## 4. Key relationships and cardinality

| Relationship | Cardinality | Meaning |
|---|---|---|
| User -> Workspace | Many-to-many through WorkspaceMember | Users can join several workspaces |
| Workspace -> Asset | One-to-many | A workspace manages multiple assets |
| Asset -> Scan | One-to-many | An asset can be scanned repeatedly |
| Scan -> ScanJob | One-to-many | A scan can run several scanners |
| Asset -> Finding | One-to-many | Findings are associated with an asset |
| Finding -> FindingOccurrence | One-to-many | One issue can be observed in many runs |
| Finding -> FindingStatusHistory | One-to-many | Status changes remain auditable |
| Workspace -> Report | One-to-many | Reports belong to a workspace |

## 5. Indexing plan

Start with indexes that match real API access patterns:

| Table | Index / constraint | Query it supports |
|---|---|---|
| users | Unique normalised email | Login and registration |
| workspace_members | PK (workspace_id, user_id) | Check membership |
| workspace_members | (user_id, status) | List a user's workspaces |
| workspace_invitations | (workspace_id, email_normalized, expires_at) | Invitation lookup |
| assets | (workspace_id, type, status) | List/filter workspace assets |
| assets | Unique repository provider ID in intended scope | Prevent duplicate repository connections |
| scans | (workspace_id, created_at DESC) | Scan history |
| scans | (asset_id, created_at DESC) | Asset scan history |
| scan_jobs | (scan_id, status) | Scan progress |
| outbox_events | Partial index on created_at where published_at IS NULL | Dispatcher polling |
| findings | Unique (workspace_id, asset_id, fingerprint) | Deduplication |
| findings | (workspace_id, status, severity) | Dashboard filters |
| findings | (asset_id, last_seen_at DESC) | Asset finding history |
| finding_occurrences | Unique (scan_job_id, occurrence_fingerprint) | Idempotent ingestion |
| finding_occurrences | (finding_id, observed_at DESC) | Finding timeline |
| reports | (workspace_id, created_at DESC) | Report list |
| audit_logs | (workspace_id, created_at DESC) | Workspace audit history |

Do not add indexes to every column. Each index costs storage and makes writes more expensive. Check query plans once the endpoints exist.

## 6. Tenant isolation rules

Every tenant-owned table should carry `workspace_id`, directly or through a parent relationship. For the highest-risk relationships, use composite foreign keys so both the child ID and workspace ID must match.

Examples:
- A scan references `assets(id, workspace_id)`.
- A finding references `assets(id, workspace_id)`.
- An occurrence references a finding and scan in the same workspace.
- A report references a scan in the same workspace.

The service layer still checks the caller's membership and role. Consider PostgreSQL row-level security as defence in depth only after connection-pooling and session-context behaviour are designed and tested. Never assume RLS is active merely because policies exist in a migration.

## 7. Deletion and retention

Avoid cascading deletion of scan evidence by default. A user removing an asset should normally archive it, preventing new scans while preserving findings and history. Workspace deletion should be a deliberate workflow with confirmation, a retention window and a defined treatment for reports and integration credentials.

Define separate retention periods for:
- Expired verification and password-reset tokens.
- Refresh-token history.
- Outbox events after successful publication.
- Scanner diagnostics and raw evidence.
- Audit logs.
- Generated reports.

The exact periods are open decisions; they should reflect privacy, storage cost and user expectations.

## 8. Prisma implementation notes

When this design becomes `schema.prisma`:

- Use `String @db.Uuid` for UUID columns and map snake_case database names with `@@map` / `@map`.
- Use Prisma enums for stable application states.
- Use explicit relation names where a model has multiple relations to User.
- Model composite unique keys and references where supported by the selected Prisma version.
- Add PostgreSQL CHECK constraints and partial indexes through reviewed SQL migrations when Prisma schema syntax does not express the required constraint.
- Keep JSON fields limited to scanner-specific data, not core query dimensions.
- Generate migrations and review the SQL; do not rely on `db push` for production schema evolution.

## 9. Decisions still to settle

1. Whether to use `citext` or application-normalised email with a unique index.
2. Exact GitHub App/OAuth credential ownership and connection model.
3. Whether domains may be registered in multiple workspaces and how duplicates are surfaced.
4. Exact scan profile and scanner-job uniqueness rules.
5. Finding fingerprint rules for each scanner and how changed locations are correlated.
6. Retention periods for audit logs, evidence, tokens and reports.
7. Whether PostgreSQL row-level security adds value for the first deployment.

## 10. Review checklist before writing migrations

- [ ] Every tenant-owned record has a clear workspace path.
- [ ] Cross-workspace foreign-key combinations are rejected.
- [ ] A workspace cannot lose its last active owner.
- [ ] Token material is never stored in plaintext.
- [ ] Scan creation and outbox event creation share one transaction.
- [ ] Queue retries cannot duplicate scan effects.
- [ ] Finding occurrences preserve scan history.
- [ ] Re-scans do not silently override manual finding decisions.
- [ ] Indexes match planned list, filter and history queries.
- [ ] Deletion and retention behaviour is explicit.

The next step is to turn this reviewed model into a Prisma schema and an initial migration, then validate the constraints against real queries and tests.

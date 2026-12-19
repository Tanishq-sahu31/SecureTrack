# Learning Notes 05 — Core Database Schema and Registration

**Project:** SecureTrack  
**Milestone:** Core user/workspace schema and registration API implementation  
**Status:** Code and migration files committed to GitHub. Local runtime/API testing status is not yet confirmed.

## 1. What this milestone adds

- Prisma models for `User`, `Workspace`, and `WorkspaceMember`.
- Workspace role enum: `OWNER`, `ADMIN`, `DEVELOPER`, `VIEWER`.
- PostgreSQL migration for the three tables, their indexes, constraints, and foreign keys.
- Registration input validation with Zod.
- Password hashing with bcryptjs.
- A registration service that creates a user, their first workspace, and an OWNER membership in one Prisma transaction.
- An Express controller and route at `POST /api/v1/auth/register`.

## 2. Data model

```text
User 1 ---- * WorkspaceMember * ---- 1 Workspace
```

A user can belong to many workspaces, and a workspace can have many users. `WorkspaceMember` is the join table and stores the user's role in that workspace.

Important constraints:
- `users.email` is unique.
- `workspaces.slug` is unique.
- `(workspace_id, user_id)` is unique, preventing duplicate membership.
- Foreign keys enforce the relationships.
- Membership rows cascade when their user or workspace is deleted.
- Workspace creator deletion is restricted while the workspace references that creator.

## 3. Registration request flow

Endpoint: `POST /api/v1/auth/register`

Example request:

```json
{
  "name": "Example User",
  "email": "user@example.com",
  "password": "Use-a-local-test-password",
  "workspaceName": "Example Workspace"
}
```

Flow:

```text
HTTP request
    |
    v
Zod validation
    |
    v
Normalize email + hash password
    |
    v
Prisma interactive transaction
    |
    +--> create User
    |
    +--> create Workspace
    |
    +--> create OWNER WorkspaceMember
    |
    v
Return safe user fields + workspace
```

The service returns only the user's id, name, and email; it does not return the password hash.

## 4. Key implementation concepts

### Validation with Zod

`registerSchema.safeParse(req.body)` validates untrusted request data and returns a success/failure result instead of throwing for ordinary validation failures.

`z.infer<typeof registerSchema>` derives a TypeScript type from the schema, reducing duplication between runtime validation and compile-time types.

### Password hashing

`bcrypt.hash(password, 12)` creates a password hash using a cost factor of 12. The raw password must never be stored or logged. Login must later use bcrypt comparison rather than decrypting a password.

### Prisma transaction

The interactive transaction groups user, workspace, and membership creation. If one operation fails, the transaction rolls back, preventing a partially created account/workspace setup.

### Separation of concerns

- `auth.routes.ts`: maps the URL and HTTP method to a controller.
- `auth.controller.ts`: validates the request and builds the HTTP response.
- `auth.service.ts`: contains registration business logic and database operations.
- `auth.validation.ts`: defines the request schema and inferred input type.

### Unique constraint errors

Prisma error code `P2002` indicates a unique constraint violation. The controller maps it to HTTP 409 Conflict. The database constraint is essential because an application-only pre-check cannot prevent concurrent duplicate registrations.

## 5. Interview questions

### Basic

**Q1. Why should passwords be hashed instead of stored as plaintext?**  
A password hash is designed to be one-way. During login, the submitted password is checked against the stored hash; the original password is not recovered.

**Q2. What is a many-to-many relationship?**  
A relationship where each record on either side can relate to multiple records on the other side. Here, users can join multiple workspaces and workspaces can contain multiple users.

**Q3. What is a join table?**  
A table that represents a many-to-many relationship. Our `workspace_members` table also stores relationship-specific data: the member's role and join time.

### Intermediate

**Q4. Why use a Prisma transaction for registration?**  
The user, workspace, and owner membership form one logical operation. A transaction ensures either all three writes commit or all are rolled back.

**Q5. What does ACID stand for?**  
Atomicity, Consistency, Isolation, and Durability. These properties describe reliable transaction behavior.

**Q6. Why keep a unique email constraint if we validate the email in the API?**  
Validation checks format, not uniqueness under concurrency. The database constraint is the final authority and prevents duplicate records even when simultaneous requests race.

**Q7. Why return HTTP 201?**  
It indicates that the request successfully created a resource.

### Advanced / scenario-based

**Q8. Two registration requests arrive simultaneously with the same email. What happens?**  
Both may pass format validation and begin processing, but the database unique constraint allows only one insert to commit. The other request receives a unique-constraint error and should be mapped to a conflict response.

**Q9. What if workspace creation fails after user creation?**  
Because both writes are in the same transaction, the user insert is rolled back too. No orphan user record is committed by this registration operation.

**Q10. Is a UUID a security boundary?**  
No. UUIDs make identifiers harder to guess, but authorization must still check the authenticated user's membership and role for every workspace-scoped operation.

**Q11. How should workspace isolation be enforced?**  
Authenticate the caller, verify membership and role for the requested workspace, and scope every workspace-owned query to that workspace. Never rely only on a client-supplied workspace ID or on UUID secrecy.

## 6. Security and implementation caveats

This is the initial registration slice, not a complete production authentication system.

Before production:
- Add login, session/refresh-token handling, logout, and account recovery.
- Add email verification and ensure unverified accounts cannot perform privileged actions.
- Add registration/login rate limits and abuse controls.
- Use a centralized error handler and structured logging; do not expose internal errors.
- Configure CORS for the actual frontend origin rather than leaving it broadly open.
- Review password policy and bcrypt cost against deployment performance.
- Consider email normalization and database collation behavior consistently.
- Ensure workspace authorization is enforced in backend services/middleware.
- Add automated tests for validation, duplicate email, transaction rollback, and successful registration.

## 7. Verification status

The code and migration were committed to GitHub. The developer said the implementation was done, but has not yet supplied the results of:
- `npm run typecheck`
- `npm run build`
- A successful registration request
- A duplicate-email registration request
- A database check confirming exactly one user, workspace, and owner membership were created

Do not describe the registration API as tested until those checks pass.

## 8. Next steps

1. Pull/sync the committed files into the local repository if needed.
2. Install dependencies with `npm install`.
3. Run `npx prisma generate`.
4. Run `npm run typecheck` and `npm run build`.
5. Test registration and duplicate email behavior.
6. Then implement login, JWT/session handling, and workspace authorization.

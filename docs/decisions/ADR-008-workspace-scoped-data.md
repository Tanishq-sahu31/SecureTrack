# ADR-008: Make workspace ownership explicit in tenant data

- **Status:** Proposed for implementation
- **Date:** 2026-12-17

## Context

A user may belong to multiple workspaces. Assets, scans, findings and reports must not become visible across those workspace boundaries. Checking permissions in application code is essential, but a mistaken relation could still connect records from different tenants.

## Decision

Tenant-owned records will carry a `workspace_id` where it is useful, and important child-to-parent relationships will use composite foreign keys that include the workspace identifier. The service layer will still authenticate the user and check membership and role on every protected operation.

## Why

This gives us two layers of protection: application-level authorisation and relational constraints that reject inconsistent tenant relationships. It also makes workspace-scoped list queries and indexes straightforward.

## Consequences and trade-offs

Some Prisma relations become more involved because they use compound unique keys. We need to inspect generated migrations and test the constraints directly. These constraints do not prove that a caller is a workspace member; they only keep the stored relationships consistent.

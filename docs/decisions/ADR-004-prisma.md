# ADR-004: Use Prisma for database access and migrations

- **Status:** Accepted for the initial build
- **Date:** 2026-12-17

## Context

The backend needs a clear, repeatable way to define relational models, evolve the schema and query PostgreSQL.

## Decision

Use Prisma as the ORM and migration tool for the Node.js API.

## Why

The schema gives the team one visible place to review models and relations. Migrations make database changes repeatable across local, test and deployment environments. Generated client APIs reduce some classes of query-shape mistakes.

## Consequences and trade-offs

Prisma does not remove the need to understand SQL, indexes, transactions or query plans. Complex queries may need carefully reviewed SQL. Production schema changes must go through migrations rather than manual edits.

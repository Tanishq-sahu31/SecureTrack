# ADR-002: Use PostgreSQL as the primary application database

- **Status:** Accepted for the initial build
- **Date:** 2026-12-17

## Context

Most core SecureTrack data has relationships: users join workspaces, workspaces own assets, assets have scans, scans contain scanner jobs, and findings have historical occurrences. We need referential integrity and transactions around these records.

## Decision

Use PostgreSQL as the source of truth for application data. Use Prisma for schema management, migrations and application queries. Keep generated report files in object storage and vector embeddings in Qdrant when the AI phase arrives.

## Why

Foreign keys, unique constraints, transactions and indexes fit the data model. JSONB can hold scanner-specific evidence where a fully relational shape would be awkward, while main finding and scan fields remain queryable.

## Consequences and trade-offs

We must design migrations carefully and use connection pooling. Some scanner evidence will be semi-structured, so JSONB shape and retention need thought. Redis is not a replacement for persistent scan records.

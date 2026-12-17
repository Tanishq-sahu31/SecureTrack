# ADR-007: Use a transactional outbox for reliable scan dispatch

- **Status:** Proposed for implementation
- **Date:** 2026-12-17

## Context

Creating a scan record in PostgreSQL and publishing a job to Redis are two separate operations. If the database commit succeeds but queue publication fails, the application can show a scan that will never run. If publication happens first and the database transaction later fails, a worker may receive a job with no corresponding durable scan record.

## Decision

Write the scan, scanner-job records and an outbox event in one PostgreSQL transaction. A dispatcher reads unsent outbox events, publishes the corresponding BullMQ jobs, and marks the events as dispatched. The dispatcher must tolerate retries and duplicate publication.

## Consequences

The outbox provides a reliable bridge between the database transaction and queue publication, but it does not make the queue exactly-once. Workers still need idempotency, and outbox rows need a cleanup and retention policy.

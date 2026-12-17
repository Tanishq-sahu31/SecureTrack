# ADR-003: Use BullMQ for the initial background-job system

- **Status:** Accepted for the initial build
- **Date:** 2026-12-17

## Context

Security scans and PDF generation can take much longer than a normal HTTP request. They need retries, concurrency limits and a way to observe progress.

## Decision

Use BullMQ with Redis for the initial background queue. The API writes durable scan and job records to PostgreSQL, then a reliable dispatcher publishes work to BullMQ. Workers process jobs outside the API process.

## Why

BullMQ provides the job lifecycle features we need without the operational overhead of introducing Kafka for a workload that is initially task-oriented.

## Consequences and trade-offs

Redis holds queue state, but PostgreSQL remains the business source of truth. Queue publication must be reliable (preferably with a transactional outbox); database writes and Redis enqueue operations are not one atomic transaction. Jobs and processors must be idempotent, and retries must be bounded.

We can revisit Kafka if a genuine event-streaming requirement appears, such as multiple independent consumers needing durable event replay.

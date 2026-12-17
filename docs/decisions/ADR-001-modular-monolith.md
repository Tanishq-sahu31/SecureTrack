# ADR-001: Use a modular monolith for the core API

- **Status:** Accepted for the initial build
- **Date:** 2026-12-17

## Context

SecureTrack has several business areas: accounts, workspaces, assets, scans, findings and reports. They need clear boundaries, but the initial workload does not justify a separate network service for every area.

## Decision

Keep the core business API in one Express application, organised into modules with explicit responsibilities and interfaces. Run background workers as separate processes. Keep the AI service separate because it has a different runtime and dependency set.

## Why this is a reasonable starting point

- One API deployment is easier to run and debug.
- Module boundaries still encourage separation of concerns.
- Database transactions are simpler within the core application.
- Workers can scale independently from request handling.
- We avoid introducing service discovery before it is useful.

## Consequences and trade-offs

The API is deployed as one unit, so a bug or release can affect multiple modules. Modules must not reach into each other's internals indiscriminately. If a module later needs independent scaling or release cadence, we can evaluate extracting it based on measured pressure rather than assuming microservices are automatically better.

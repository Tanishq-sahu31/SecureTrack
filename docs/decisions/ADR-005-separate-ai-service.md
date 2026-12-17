# ADR-005: Keep AI/RAG in a separate service and add it after scanning

- **Status:** Accepted for the planned AI phase
- **Date:** 2026-12-17

## Context

The core application is Node.js, while the proposed retrieval and model tooling is Python-based. AI explanations are useful only after SecureTrack has reliable scan results and finding records to explain.

## Decision

Build the scanning and vulnerability-management workflow first. Introduce a separate Python FastAPI service for AI/RAG later. The Express API remains the policy boundary and must authorise access before passing private finding context to the AI service.

## Why

This avoids delaying the core product on model selection, embeddings and evaluation. It also keeps Python-specific dependencies out of the API runtime.

## Consequences and trade-offs

The AI feature requires an internal service contract, service authentication, timeouts and data-handling rules. Retrieval must be tenant-aware and must not turn vector search into an alternative path around workspace authorisation. External model use needs explicit approval for the data sent.

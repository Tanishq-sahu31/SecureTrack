# ADR-009: Separate tracked findings from scan occurrences

- **Status:** Proposed for implementation
- **Date:** 2026-12-17

## Context

A vulnerability scanner can report the same issue on multiple runs. Treating every report as a brand-new finding would make the dashboard noisy and make it difficult to see whether an issue is recurring or has been fixed.

## Decision

Use a canonical `Finding` record for the issue we track, and a separate `FindingOccurrence` record for each observation produced by a scanner job. A stable fingerprint, scoped to the asset, is used to correlate observations.

## Why

The finding becomes the place to manage ownership and workflow status. Occurrences preserve which scan saw the issue, which scanner reported it and what evidence was returned. This gives us a useful history without duplicating the issue card every time.

## Consequences and trade-offs

Fingerprinting is not trivial. Different scanners describe locations differently, and line numbers can move between commits. Each scanner needs a documented fingerprint strategy and fixture-based tests. Re-detection must not silently overwrite a user's accepted-risk or remediation decision.

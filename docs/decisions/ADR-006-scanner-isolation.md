# ADR-006: Run scanners in constrained execution environments

- **Status:** Accepted as a security requirement
- **Date:** 2026-12-17

## Context

Repository contents and scanner inputs are untrusted. A vulnerability tool may parse hostile files, consume excessive resources or attempt network access. Running scanners with the API process's privileges would create an unnecessarily large blast radius.

## Decision

Execute scanner processes in separate, restricted containers or equivalent sandboxes. Apply resource and time limits, minimise mounts and credentials, run as non-root, and control network egress. Do not expose the host Docker socket to scanner jobs.

## Why

Isolation limits the damage a malicious repository or scanner failure can cause. It also makes scanner versions and execution settings more reproducible.

## Consequences and trade-offs

The worker needs a controlled way to provide input and collect output. Container orchestration and cleanup add implementation work, but are essential for a product that processes untrusted targets.

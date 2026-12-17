# SecureTrack documentation

This folder holds the working design notes for SecureTrack. The documents explain decisions that affect implementation; they should not describe a feature as finished before it exists.

## Documents

| Document | Purpose | Status |
|---|---|---|
| [Requirements](requirements.md) | Product scope, users, functional and operational requirements | Draft |
| [Architecture](architecture.md) | Runtime components and how requests and background work move through them | Draft |
| [Database design](database-design.md) | Tables, relationships, constraints, indexes and historical data | Draft for review |
| [Folder structure](folder-structure.md) | Planned repository layout and file responsibilities | Draft for review |
| [API specification](api-documentation.md) | Routes, access rules and request/response contracts | Pending |
| [Security design](security-design.md) | Trust boundaries, threats and controls | Draft |
| [Development plan](development-plan.md) | Build order and completion checks | Draft |
| [Decisions](decisions/) | Short records of important technical choices | In progress |

## How to read these notes

Start with the requirements, then the architecture and database design. The API and security documents depend on those decisions. The folder structure should follow the module boundaries rather than dictate them.

These notes will change as we learn from implementation and testing. When a decision changes, update the relevant document and decision record together.

## How we will use documentation

Keep documents focused on decisions, contracts, security boundaries and operational instructions. Do not write a page for every small implementation detail. Update a document when code changes make it inaccurate or when a decision needs to be explained.

## Status convention

- **Pending** — not reviewed yet.
- **Draft** — initial proposal; details may change.
- **In progress** — being actively refined.
- **Reviewed** — agreed for the current milestone.
- **Implemented** — code exists.
- **Verified** — implementation has passed the stated checks.

A design document marked Reviewed does not mean the corresponding feature is implemented.

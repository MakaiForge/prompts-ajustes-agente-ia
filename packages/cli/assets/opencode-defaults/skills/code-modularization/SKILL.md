---
name: code-modularization
description: Use when splitting large codebases, extracting modules, reducing coupling, or planning refactors.
---

# Code Modularization

## Workflow
1. Inspect project and entrypoints.
2. Map dependencies/cycles/responsibilities.
3. Propose incremental extraction (ports/adapters).
4. Identify regression risks and tests.
5. Implement only after plan when structural.

## Rules
- Split by responsibility, not file size.
- Consult `knowledge/dev/modularization.md` and `knowledge/dev/architecture.md`.

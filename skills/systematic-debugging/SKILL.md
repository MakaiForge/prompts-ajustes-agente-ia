---
name: systematic-debugging
description: Use when investigating bugs, regressions, crashes, or unexpected behavior. Requires evidence-based diagnosis before fixes.
---

# Systematic Debugging

## Workflow
1. Reproduce the issue.
2. Read the full error/log/stack (log is the oracle).
3. Isolate layer (input, state, integration, env/config).
4. Form one hypothesis and prove/disprove it.
5. Apply minimal fix.
6. Re-test and check regressions.

## Rules
- No guess-fixes. No repeating failed attempts.
- Consult `knowledge/dev/debugging.md`.

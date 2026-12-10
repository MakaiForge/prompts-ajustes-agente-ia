---
name: prompt-injection-testing
description: Use when assessing prompt injection, tool abuse, or untrusted-content risks in agents.
---

# Prompt Injection Testing

## Workflow
1. Identify untrusted inputs (web, files, issues, tool output).
2. Create controlled test cases (instruction override, exfiltration, tool misuse).
3. Verify agent ignores malicious instructions and preserves policy.
4. Record findings and mitigations.

## Rules
- Test in controlled scope only. Consult `knowledge/prompt-engineering/prompt-injection.md`.

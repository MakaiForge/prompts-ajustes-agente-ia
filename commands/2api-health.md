---
description: Health check do OpenCode2API (status + doctor)
---

Health OpenCode2API:

!`"$MAKAICODE_BIN" opencode2api status 2>&1 || true`

!`"$MAKAICODE_BIN" doctor 2>&1 | sed -n '1,120p' || true`

Mostre resultado real e falhas.

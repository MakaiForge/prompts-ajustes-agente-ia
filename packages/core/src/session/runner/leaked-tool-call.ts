export * as LeakedToolCall from "./leaked-tool-call.js"

/**
 * Models sometimes print a tool call as prose instead of emitting it as a real tool call:
 *
 *   {"name":"mcp_be6bdfe81ec4","arguments":{"code":"..."}}
 *
 * Nothing executes and the turn just ends, so the session looks stuck. This detects that
 * shape in the assistant's final text so the runner can nudge the model once to reissue the
 * call properly instead of going idle.
 */

export interface Leaked {
  readonly name: string
  /** True when "arguments" is present and is a JSON object (a real call shape, not just a mention). */
  readonly hasArguments: boolean
}

const CANDIDATE = /\{\s*"name"\s*:\s*"([^"]+)"\s*(?:,\s*"arguments"\s*:\s*)?/

/** Scans text for a leaked tool call whose name is one of the tools the request advertised. */
export function detect(text: string, known: Iterable<string>): Leaked | undefined {
  if (!text) return undefined
  const names = known instanceof Set ? known : new Set(known)
  if (names.size === 0) return undefined
  for (const match of text.matchAll(new RegExp(CANDIDATE, "g"))) {
    const name = match[1]
    if (!name || !names.has(name)) continue
    // Confirm the object after the name carries an arguments object, so a passing
    // mention like {"name":"shell"} in prose is not treated as a leaked call.
    const start = match.index ?? 0
    const slice = leadingObject(text.slice(start))
    if (!slice) continue
    const args = parseArgs(slice)
    if (args === "invalid") continue
    if (args === "missing") return { name, hasArguments: false }
    return { name, hasArguments: true }
  }
  return undefined
}

function leadingObject(input: string): string | undefined {
  // Brace matching that respects strings and escapes.
  let depth = 0
  let inString = false
  let escaped = false
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    if (inString) {
      if (escaped) escaped = false
      else if (ch === "\\") escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') inString = true
    else if (ch === "{") depth++
    else if (ch === "}") {
      depth--
      if (depth === 0) return input.slice(0, i + 1)
    }
  }
  return undefined
}

/** Locate the "arguments" value. If present it must parse as an object; otherwise treat as leaked. */
function parseArgs(slice: string): "missing" | "ok" | "invalid" {
  const marker = /"arguments"\s*:\s*/g
  let match: RegExpExecArray | null
  while ((match = marker.exec(slice))) {
    const rest = slice.slice(match.index + match[0].length)
    // Fast path: valid JSON object.
    const start = rest.indexOf("{")
    if (start === 0) {
      const end = leadingObject(rest)
      if (end) {
        try {
          const v = JSON.parse(end)
          if (typeof v === "object" && v !== null && !Array.isArray(v)) return "ok"
        } catch {
          // Common leaked case: the arguments object was printed but not valid JSON (truncated/pretty-printed).
          return "ok"
        }
      }
      return "ok"
    }
    // Arguments value is not an object (e.g. null/string) => not a call shape.
    const parsed = parseValue(rest)
    if (parsed === undefined) return "invalid"
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) return "ok"
    return "missing"
  }
  return "missing"
}

function parseValue(input: string): unknown {
  const trimmed = input.trimStart()
  const token = trimmed.match(/^(true|false|null|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|"(?:\\.|[^"\\])*")/)
  if (token) {
    try { return JSON.parse(token[0]) } catch { return undefined }
  }
  return undefined
}

/** Short nudge telling the model to reissue the call as a real tool call. */
export function nudge(leaked: Leaked): string {
  return [
    `Your last message printed a call to the tool "${leaked.name}" as text instead of actually calling it, so it did not run.`,
    `Reissue it now as a real tool call to "${leaked.name}" with the same arguments. Do not print the call as prose.`,
  ].join(" ")
}

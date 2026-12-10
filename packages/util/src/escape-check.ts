// Catches source files whose string escapes were eaten by a write that interpreted the text as
// a string (the bug that broke greenhill/music.ts: "\n" became a real newline inside a literal,
// and \w / \s / \$ disappeared from a regex). It is deliberately conservative, reporting only:
//
//   - unterminated-string: a line with an odd number of unescaped quotes of one kind
//   - unterminated-regex:  a regex literal that opens and never closes on its line
//   - eaten-escape:        a regex with a strong sign of a lost backslash, i.e. a bare
//                          quantifier right after a character class ("[A-Za-z_]w*" for \w*),
//                          a bare "$?" right after "(" ("($?)" for (\$?)), or the same class
//                          letter both escaped and bare in one regex ("\s+ ... s+")
//
// Comments are skipped, so prose is never counted.

export type Problem = {
  file: string
  line: number
  kind: "unterminated-string" | "unterminated-regex" | "eaten-escape"
  text: string
}

/** Lines that are pure comments, or inside a block comment. */
function isComment(line: string) {
  const trimmed = line.trimStart()
  return trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*")
}

/** Counts unescaped quote characters of one kind, ignoring escapes. */
function quotes(line: string, kind: string): number {
  let count = 0
  for (let i = 0; i < line.length; i++) {
    if (line[i] === "\\") {
      i++
      continue
    }
    if (line[i] === kind) count++
  }
  return count
}

/** Toggles across a backtick so a template that opens on one line and closes on another is not flagged. */
function countTicks(line: string): number {
  let count = 0
  for (let i = 0; i < line.length; i++) {
    if (line[i] === "\\") {
      i++
      continue
    }
    if (line[i] === "`") count++
  }
  return count
}

/** The first regex literal on the line, if any, as its body (without the slashes). */
function regexBody(line: string): string | undefined {
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!
    if (ch === "/" && line[i + 1] !== "/" && line[i + 1] !== "*") {
      const before = line.slice(0, i).trimEnd()
      const prev = before[before.length - 1]
      // A regex literal starts where an expression can: after = ( [ , : ! & | ? { ; or at the start.
      if (prev === undefined || "=([,:!&|?{;".includes(prev)) {
        let body = ""
        for (let j = i + 1; j < line.length; j++) {
          if (line[j] === "\\") {
            body += line[j]! + (line[j + 1] ?? "")
            j++
            continue
          }
          if (line[j] === "/") return body
          body += line[j]
        }
        return undefined
      }
    }
  }
  return undefined
}

/** A strong sign that a backslash was eaten inside a regex body. */
function eatenEscape(body: string): string | undefined {
  // "[A-Za-z_]w*" is what "[A-Za-z_]\\w*" becomes: a class letter right after a closed class, quantified.
  const classThenBare = /\][dwsbDWSB][*+?]/.exec(body)
  if (classThenBare) return classThenBare[0]
  // "($?)" is what "(\\$?)" becomes: a bare dollar before a quantifier inside a group.
  const bareDollar = /\(\$[*+?]/.exec(body)
  if (bareDollar) return bareDollar[0]
  // The same class letter both escaped and bare, quantified, in one regex ("\\s+ ... s+").
  for (const letter of "dwsbDWSB") {
    const escaped = new RegExp("\\\\" + letter).test(body)
    const bare = new RegExp("[A-Za-z0-9_]" + letter + "[*+?]").test(body)
    if (escaped && bare) return letter
  }
  return undefined
}

export function scanText(file: string, text: string): Problem[] {
  const problems: Problem[] = []
  const lines = text.split("\n")
  let inBlock = false
  let inTemplate = false
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!
    const lineNumber = index + 1
    const trimmed = line.trimStart()
    if (inTemplate) {
      if (countTicks(line) % 2 === 1) inTemplate = false
      continue
    }
    // The content after an opening backtick is template text, not code: only check what comes before it.
    const opensTemplate = countTicks(line) % 2 === 1
    if (opensTemplate) inTemplate = true
    const code = opensTemplate ? line.slice(0, line.indexOf("`")) : line
    if (inBlock) {
      if (trimmed.includes("*/")) inBlock = false
      continue
    }
    if (trimmed.startsWith("/*")) {
      inBlock = !trimmed.includes("*/")
      continue
    }
    if (isComment(line)) continue

    if (quotes(code, '"') % 2 === 1 || quotes(code, "'") % 2 === 1) {
      problems.push({ file, line: lineNumber, kind: "unterminated-string", text: line.trim() })
      continue
    }

    const body = regexBody(code)
    if (body !== undefined) {
      const eaten = eatenEscape(body)
      if (eaten) problems.push({ file, line: lineNumber, kind: "eaten-escape", text: `/${body}/ :: ${eaten}` })
    } else if (/(^|[=(,:!&|?{;])\s*\/(?!\/)/.test(code) && !/\/\s*>\s*$/.test(code)) {
      problems.push({ file, line: lineNumber, kind: "unterminated-regex", text: line.trim() })
    }
  }
  return problems
}

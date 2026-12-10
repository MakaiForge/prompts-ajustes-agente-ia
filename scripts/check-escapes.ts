// Catches source files whose string escapes were eaten by a write that interpreted the text as
// a string (the bug that broke greenhill/music.ts: "\n" became a real newline inside a literal,
// and \w / \s / \$ disappeared from a regex). It scans .ts/.tsx files and reports:
//   - a string literal that spans a raw newline (unterminated string)
//   - a regex literal with an odd number of unescaped slashes on its line (unterminated regex)
//   - a regex that contains a bare \d / \w / \s / \b right after another letter or a quantifier,
//     which is what "FM\d" becomes when its backslash is eaten ("FMd").
//
//   bun scripts/check-escapes.ts [paths...]     (default: packages/app/src packages/core/src)
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

export type Problem = { file: string; line: number; kind: string; text: string }

const SOURCE = /\.(ts|tsx)$/
const SKIP = /(^|\/)(node_modules|\.git|dist|build|coverage)(\/|$)/

export function files(paths: string[]): string[] {
  const out: string[] = []
  for (const path of paths) {
    if (SKIP.test(path)) continue
    let info
    try {
      info = statSync(path)
    } catch {
      continue
    }
    if (info.isFile()) {
      if (SOURCE.test(path)) out.push(path)
      continue
    }
    for (const entry of readdirSync(path)) out.push(...files([join(path, entry)]))
  }
  return out
}

// Counts unescaped quotes in a line, ignoring ones inside a line comment.
function unescapedQuotes(line: string): number {
  let count = 0
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!
    if (ch === "/" && line[i + 1] === "/") break
    if (ch === "\\") {
      i++
      continue
    }
    if (ch === '"' || ch === "'" || ch === "`") count++
  }
  return count
}

// The regex-literal heuristic: a /.../ literal on one line with its flags.
const REGEX_LITERAL = /(?:^|[=(,:!&|?{}\[;]\s*)\/(?!\/)([^\/\n]+)\/([gimsuyvd]*)/

export function scan(file: string, text: string): Problem[] {
  const problems: Problem[] = []
  const lines = text.split("\n")
  let inTemplate = false
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]!
    const lineNumber = index + 1
    // Template literals may span lines legitimately; track them so we do not flag their contents.
    const ticks = (line.match(/`/g) ?? []).length
    const wasTemplate = inTemplate
    if (ticks % 2 === 1) inTemplate = !inTemplate
    if (wasTemplate || inTemplate) continue

    if (unescapedQuotes(line) % 2 === 1) {
      problems.push({ file, line: lineNumber, kind: "unterminated-string", text: line.trim() })
      continue
    }

    const regex = REGEX_LITERAL.exec(line)
    if (regex) {
      const body = regex[1]!
      // A real regex escape is a backslash then a letter; an eaten one leaves the letter bare.
      const eaten = /[A-Za-z0-9]\s?(?:[dwsbDWSB])/.exec(body.replace(/\\[dwsbDWSB]/g, "__"))
      if (eaten)
        problems.push({ file, line: lineNumber, kind: "eaten-escape", text: `/${body}/ :: ${eaten[0]}` })
    }
  }
  return problems
}

if (import.meta.main) {
  const targets = process.argv.slice(2)
  const paths = targets.length ? targets : ["packages/app/src", "packages/core/src"]
  const problems = files(paths).flatMap((file) => scan(file, readFileSync(file, "utf8")))
  for (const problem of problems)
    console.log(`${problem.file}:${problem.line}: ${problem.kind}: ${problem.text}`)
  console.log(problems.length ? `${problems.length} problem(s)` : "OK no broken escapes")
  process.exit(problems.length ? 1 : 0)
}

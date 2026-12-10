export * as SourceControlCommand from "./command.js"

/**
 * Spawns a program with an argument vector, never a shell string.
 *
 * A shell would re-parse branch names, commit messages and tokens, so a branch
 * called `feat/x; rm -rf ~` would run. Passing argv keeps every value a single
 * opaque argument on every platform (cmd.exe included, where it is never used).
 */
export interface ExecOptions {
  readonly cwd?: string
  readonly env?: Record<string, string | undefined>
  readonly stdin?: string
}

export interface ExecResult {
  readonly code: number
  readonly stdout: string
  readonly stderr: string
}

export class ExecError extends Error {
  readonly argv: readonly string[]
  readonly code: number
  readonly stderr: string

  constructor(argv: readonly string[], code: number, stderr: string) {
    const command = argv[0] ?? "<empty>"
    super(`${command} exited with code ${code}${stderr.trim() ? `: ${stderr.trim().split("\n").slice(-3).join(" | ")}` : ""}`)
    this.name = "SourceControlExecError"
    this.argv = argv
    this.code = code
    this.stderr = stderr
  }
}

export async function exec(argv: readonly string[], options: ExecOptions = {}): Promise<ExecResult> {
  if (argv.length === 0) throw new Error("exec: empty argv")
  const proc = Bun.spawn([...argv], {
    cwd: options.cwd,
    // An undefined entry inherits the parent variable, which keeps PATH and HOME intact.
    env: options.env ? { ...process.env, ...options.env } : process.env,
    stdin: options.stdin === undefined ? "ignore" : new TextEncoder().encode(options.stdin),
    stdout: "pipe",
    stderr: "pipe",
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { code, stdout, stderr }
}

/** Like `exec`, but a non-zero exit becomes an `ExecError` carrying the last stderr lines. */
export async function execOrThrow(argv: readonly string[], options: ExecOptions = {}): Promise<ExecResult> {
  const result = await exec(argv, options)
  if (result.code !== 0) throw new ExecError(argv, result.code, result.stderr)
  return result
}

export * as BackgroundTool from "./background.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Clock, Deferred, Effect, Schema } from "effect"
import { Agent } from "../../agent.js"
import { FileAccess } from "../../file-access.js"
import { Job } from "../../job.js"
import { Permission } from "../../permission.js"
import { Session } from "../../session.js"
import { SessionBackground } from "../../session/background.js"
import { SessionSchema } from "../../session/schema.js"
import { Shell } from "../../shell.js"
import { ShellPermissions } from "../../shell/permissions.js"
import { ShellResult } from "../../shell/result.js"
import { ShellSelect } from "../../shell/select.js"
import { Environment } from "../../environment/index.js"
import { BackgroundResult } from "../../session/background-result.js"
import { toolFailure } from "../runtime.js"
import type { Shell as ShellSchema } from "@opencode/schema/shell"
import type { SessionMessage } from "../../session/message.js"

const StartInput = Schema.Struct({
  command: Schema.String.annotate({ description: "Shell command to run in background" }),
  workdir: Schema.optionalKey(Schema.String).annotate({ description: "Working directory (default: session cwd)" }),
  timeout: Schema.optionalKey(Schema.Number).annotate({ description: "Optional timeout ms (0 = no timeout)" }),
  description: Schema.optionalKey(Schema.String).annotate({ description: "Short label for this job" }),
})

const IDInput = Schema.Struct({
  id: Schema.String.annotate({ description: "Background job ID (or shell ID)" }),
})

const OutputInput = Schema.Struct({
  id: Schema.String.annotate({ description: "Background job ID (or shell ID)" }),
  cursor: Schema.optionalKey(Schema.Number).annotate({ description: "Byte cursor offset (default 0)" }),
  limit: Schema.optionalKey(Schema.Number).annotate({ description: "Max bytes to return (default 65536)" }),
})

const WaitInput = Schema.Struct({
  id: Schema.String.annotate({ description: "Background job ID" }),
  timeout: Schema.optionalKey(Schema.Number).annotate({ description: "Max wait ms (default 120000)" }),
})

const ListInput = Schema.Struct({
  all: Schema.optionalKey(Schema.Boolean).annotate({ description: "Include descendant sessions (default true)" }),
  status: Schema.optionalKey(Schema.Literals(["running", "completed", "error", "cancelled"])).annotate({
    description: "Filter by status",
  }),
})

const CleanupInput = Schema.Struct({
  older_than_ms: Schema.optionalKey(Schema.Number).annotate({ description: "Only cleanup finished jobs older than this ms (default 0)" }),
})

type JobInfo = {
  id: string
  type: string
  title?: string
  status: "running" | "completed" | "error" | "cancelled"
  started_at: number
  completed_at?: number
  output?: string
  error?: string
  notificationID?: SessionMessage.ID
  metadata?: Record<string, unknown>
}

const fmt = (job: JobInfo) => ({
  id: job.id,
  type: job.type,
  title: job.title,
  status: job.status,
  started_at: job.started_at,
  ...(job.completed_at !== undefined ? { completed_at: job.completed_at } : {}),
  ...(job.error ? { error: job.error } : {}),
  ...(job.metadata ? { metadata: job.metadata } : {}),
})

const ownsMeta = (job: JobInfo, sessionID: string) => {
  const meta = (job.metadata ?? {}) as Record<string, unknown>
  return meta.sessionID === sessionID
}

const txt = (value: unknown) => {
  const s = typeof value === "string" ? value : JSON.stringify(value, null, 2)
  return { output: s, content: [{ type: "text" as const, text: s }] }
}

type FinalOutput = ReturnType<typeof ShellResult.output> & {
  status: "completed"
  wallTimeSeconds: number
  outputPath?: string
}

const finished = Effect.fnUntraced(function* (shell: Shell.Interface, info: ShellSchema.Info) {
  const result = yield* shell.result(info)
  if (!result.capture) return yield* new Shell.NotFoundError({ id: info.id })
  const completed = result.info.time.completed ?? (yield* Clock.currentTimeMillis)
  const out: FinalOutput = {
    ...ShellResult.output(result),
    status: "completed" as const,
    wallTimeSeconds: Math.max(0, completed - result.info.time.started) / 1_000,
    ...(result.capture.truncated ? { outputPath: result.info.file } : {}),
  }
  return out
})

const notify = Effect.fnUntraced(function* (input: {
  sessions: Pick<Session.Interface, "synthetic">
  jobs: Job.Interface
  sessionID: SessionSchema.ID
  id: string
  shellID: string
  command: string
  settled: Deferred.Deferred<FinalOutput>
}) {
  const info = (yield* input.jobs.wait({ id: input.id })).info
  if (!info || info.status === "running") return
  const output = info.status === "completed" ? yield* Deferred.await(input.settled) : undefined
  const body = output ? (info.output ?? "") : info.status === "error" ? (info.error ?? "Command failed") : "Cancelled"
  yield* input.sessions
    .synthetic({
      ...(info.notificationID ? { id: info.notificationID } : {}),
      sessionID: input.sessionID,
      description: input.command,
      ...ShellResult.notification({
        jobID: input.id,
        shellID: input.shellID,
        command: input.command,
        state: info.status,
        text: body,
        output,
      }),
    })
    .pipe(Effect.catchTag("Session.NotFoundError", () => Effect.void))
  if (info.notificationID) yield* input.jobs.completeBackground(info.notificationID)
})

export const Plugin = {
  id: "opencode.tool.background",
  effect: Effect.fn("BackgroundTool.Plugin")(function* (ctx: Context) {
    const jobs = yield* Job.Service
    const shell = yield* Shell.Service
    const sessions = yield* Session.Service
    const access = yield* FileAccess.Service
    const permission = yield* Permission.Service
    const agents = yield* Agent.Service
    const cwd = yield* Environment.workingDirectoryResolver
    const shellSelect = yield* ShellSelect.Service
    const shellName = shellSelect.resolve({ priority: "compat" })

    const bgStore = {
      get: (id: SessionSchema.ID) =>
        sessions.get(id).pipe(Effect.catchTag("Session.NotFoundError", () => Effect.succeed(undefined))),
    }

    const canSee = (sessionID: SessionSchema.ID, job: JobInfo) =>
      Effect.gen(function* () {
        if (ownsMeta(job, sessionID)) return true
        const listed = yield* SessionBackground.list(jobs, bgStore, { sessionID, descendants: true })
        return listed.some((item) => item.id === job.id)
      })

    const getOwned = (sessionID: SessionSchema.ID, id: string) =>
      Effect.gen(function* () {
        const job = (yield* jobs.get(id)) as JobInfo | undefined
        if (!job) return yield* new ToolFailure({ message: `Background job not found: ${id}` })
        if (!(yield* canSee(sessionID, job)))
          return yield* new ToolFailure({ message: `Background job not accessible from this session: ${id}` })
        return job
      })

    yield* ctx.tool.transform((editor) => {
      editor.add({
        name: "background_start",
        description:
          "Start a shell command as a real background job (returns job/shell ID, log path). Use for long builds/tests/downloads. The session will be notified automatically when it finishes.",
        input: StartInput,
        output: Schema.String,
        execute: (input, context) =>
          Effect.gen(function* () {
            const work = yield* cwd
            const target = yield* access.resolve({
              path: input.workdir ?? work.absolute,
              base: input.workdir === undefined ? work : undefined,
              kind: "directory",
            })
            const command = input.command
            const selected = yield* shellName
            const requests = yield* ShellPermissions.requests(access, {
              command,
              program: selected,
              target,
              policy: Effect.gen(function* () {
                const session = yield* sessions.get(context.sessionID)
                const agent = yield* agents.resolve(context.agent)
                return Permission.Policy.fromRules(agent?.permissions ?? [], session.permissions ?? [])
              }),
            })
            yield* Effect.forEach(
              requests,
              (request) =>
                permission.assert({ ...request, ...Permission.invocation(context) }),
              { discard: true },
            )

            const info = yield* shell.create(
              {
                command,
                cwd: target.absolute,
                environment: target.environment,
                timeout: input.timeout ?? 0,
                shell: selected,
                metadata: { sessionID: context.sessionID, callID: context.id, background: true },
                waited: false,
                toolCall: { sessionID: context.sessionID, assistantMessageID: context.messageID, callID: context.id },
              },
              (invocation) =>
                Effect.gen(function* () {
                  invocation.env.AGENT = "1"
                  invocation.env.OPENCODE = "1"
                  invocation.env.AI_AGENT ||= "opencode"
                  invocation.env.OPENCODE_SESSION_ID = context.sessionID
                }),
            )

            const settled = yield* Deferred.make<FinalOutput>()
            const job = yield* jobs.start({
              id: info.id,
              type: "shell",
              title: input.description ?? command,
              metadata: { sessionID: context.sessionID, shellID: info.id },
              recovery: { kind: "shell", sessionID: context.sessionID, shellID: info.id, command },
              background: true,
              run: finished(shell, info).pipe(
                Effect.tap((output) => Deferred.succeed(settled, output)),
                Effect.map((output) => {
                  const msg = [output.output]
                  const notice = ShellResult.notice(output)
                  if (notice) msg.push(notice)
                  return msg.filter(Boolean).join("\n\n")
                }),
                Effect.onInterrupt(() => shell.stop(info.id, "killed").pipe(Effect.ignore, Effect.asVoid)),
              ),
              cancel: shell.stop(info.id, "killed").pipe(Effect.ignore, Effect.asVoid),
            })
            yield* jobs.background(job.id)
            yield* shell.watch(
              notify({
                sessions,
                jobs,
                sessionID: context.sessionID,
                id: job.id,
                shellID: info.id,
                command,
                settled,
              }),
            )

            yield* sessions
              .synthetic({
                sessionID: context.sessionID,
                description: command,
                text: BackgroundResult.render(
                  `kind="shell" id="${job.id}" state="running" command="${command.replaceAll('"', "'")}"`,
                  [
                    "Background",
                    `  ${input.description ?? command}`,
                    `  ID: ${job.id}`,
                    `  command: ${command}`,
                    `  log: ${info.file}`,
                    `  status: RUNNING`,
                  ].join("\n"),
                ),
                metadata: { source: "background", jobID: job.id, shellID: info.id, state: "running" },
                resume: false,
              })
              .pipe(Effect.catchTag("Session.NotFoundError", () => Effect.void), Effect.ignore)

            return txt({
              ok: true,
              job: {
                id: job.id,
                shellID: info.id,
                pid: info.pid,
                log: info.file,
                status: "running",
                command,
                description: input.description ?? command,
              },
              message: "Background job started. You will be notified automatically when it finishes.",
            })
          }).pipe(Effect.mapError(toolFailure("Unable to start background job"))),
      })

      editor.add({
        name: "background_list",
        description: "List real background jobs for the current session (and descendants by default).",
        input: ListInput,
        output: Schema.String,
        execute: (input, context) =>
          Effect.gen(function* () {
            const items = yield* SessionBackground.list(jobs, bgStore, {
              sessionID: context.sessionID,
              descendants: input.all !== false,
              ...(input.status ? { status: input.status } : {}),
            })
            return txt({ jobs: items, count: items.length })
          }).pipe(Effect.mapError(toolFailure("Unable to list background jobs"))),
      })

      editor.add({
        name: "background_status",
        description: "Get real status of a background job by ID.",
        input: IDInput,
        output: Schema.String,
        execute: (input, context) =>
          Effect.gen(function* () {
            const job = yield* getOwned(context.sessionID, input.id)
            const shellID = String((job.metadata as any)?.shellID ?? "")
            const sh = shellID
              ? yield* shell.get(shellID as any).pipe(Effect.catchTag("Shell.NotFoundError", () => Effect.succeed(undefined)))
              : undefined
            return txt({
              job: fmt(job),
              ...(sh
                ? {
                    shell: {
                      id: sh.id,
                      status: sh.status,
                      pid: sh.pid,
                      file: sh.file,
                      exit: sh.exit,
                      signal: sh.signal,
                    },
                  }
                : {}),
            })
          }).pipe(Effect.mapError(toolFailure("Unable to get background job status"))),
      })

      editor.add({
        name: "background_output",
        description: "Read background shell job output incrementally (by byte cursor).",
        input: OutputInput,
        output: Schema.String,
        execute: (input, context) =>
          Effect.gen(function* () {
            const job = (yield* jobs.get(input.id)) as JobInfo | undefined
            if (job && !(yield* canSee(context.sessionID, job)))
              return yield* new ToolFailure({ message: `Background job not accessible from this session: ${input.id}` })
            const shellID = String((job?.metadata as any)?.shellID ?? input.id)
            const out = yield* shell
              .output(shellID as any, { cursor: input.cursor ?? 0, limit: input.limit ?? 65536 } as any)
              .pipe(Effect.catchTag("Shell.NotFoundError", () => Effect.succeed(undefined)))
            if (!out) {
              if (job) return txt({ job: fmt(job), output: job.output ?? job.error ?? "", note: "No shell output file; showing job record." })
              return yield* new ToolFailure({ message: `Background job not found: ${input.id}` })
            }
            const info = yield* shell.get(shellID as any).pipe(Effect.catchTag("Shell.NotFoundError", () => Effect.succeed(undefined)))
            return txt({
              id: input.id,
              shellID,
              status: info?.status ?? job?.status,
              output: out.output,
              cursor: out.cursor,
              size: out.size,
              truncated: out.truncated,
              has_more: out.cursor < out.size,
              ...(info?.exit !== undefined ? { exit: info.exit } : {}),
              ...(info?.file ? { log: info.file } : {}),
            })
          }).pipe(Effect.mapError(toolFailure("Unable to read background job output"))),
      })

      editor.add({
        name: "background_wait",
        description: "Wait for a background job to finish. Returns when completed/error/cancelled or timeout.",
        input: WaitInput,
        output: Schema.String,
        execute: (input, context) =>
          Effect.gen(function* () {
            yield* getOwned(context.sessionID, input.id)
            const result = yield* jobs.wait({ id: input.id, timeout: input.timeout ?? 120000 })
            const job = (result.info ?? (yield* jobs.get(input.id))) as JobInfo | undefined
            return txt({ timedOut: result.timedOut, job: job ? fmt(job) : undefined })
          }).pipe(Effect.mapError(toolFailure("Unable to wait for background job"))),
      })

      editor.add({
        name: "background_cancel",
        description: "Cancel a running background job by ID (session-owned only).",
        input: IDInput,
        output: Schema.String,
        execute: (input, context) =>
          Effect.gen(function* () {
            yield* getOwned(context.sessionID, input.id)
            const job = (yield* jobs.cancel(input.id)) as JobInfo | undefined
            return txt({ ok: !!job, job: job ? fmt(job) : undefined })
          }).pipe(Effect.mapError(toolFailure("Unable to cancel background job"))),
      })

      editor.add({
        name: "background_cleanup",
        description: "Cleanup finished session background job records (completed/error/cancelled). Does not kill running jobs.",
        input: CleanupInput,
        output: Schema.String,
        execute: (input, context) =>
          Effect.gen(function* () {
            const items = yield* SessionBackground.list(jobs, bgStore, { sessionID: context.sessionID, descendants: true })
            const now = Date.now()
            const minAge = input.older_than_ms ?? 0
            const done = items.filter((i) => i.status !== "running" && (i.time.completed ?? now) + minAge <= now)
            let removed = 0
            for (const item of done) {
              const row = (yield* jobs.get(item.id)) as JobInfo | undefined
              if (row?.notificationID) {
                yield* jobs.deleteBackgroundRow(row.notificationID).pipe(Effect.ignore)
                removed++
              }
            }
            return txt({ ok: true, removed, considered: done.length })
          }).pipe(Effect.mapError(toolFailure("Unable to cleanup background jobs"))),
      })
    })
  }),
}

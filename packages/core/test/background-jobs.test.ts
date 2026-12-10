import { describe, expect } from "bun:test"
import { Database } from "@opencode/core/database/database"
import { Job } from "@opencode/core/job"
import { JobTable } from "@opencode/core/job/sql"
import { SessionBackground } from "@opencode/core/session/background"
import { SessionSchema } from "@opencode/core/session/schema"
import { AppNodeBuilder } from "@opencode/core/effect/app-node-builder"
import { Global } from "@opencode/util/global"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { Deferred, Effect } from "effect"
import { testEffect } from "./lib/effect"

const it = testEffect(AppNodeBuilder.build(LayerNode.group([Job.node, Database.node, Global.node])))

const sessionA = SessionSchema.ID.make("ses_bg_a")
const sessionB = SessionSchema.ID.make("ses_bg_b")
const store = { get: (_id: SessionSchema.ID) => Effect.succeed(undefined) }

const waitMs = (ms: number) => Effect.promise(() => new Promise<void>((r) => setTimeout(r, ms)))

describe("Background jobs (Makai tools foundation)", () => {
  it.live("quick background job completes and keeps output", () =>
    Effect.gen(function* () {
      const jobs = yield* Job.Service
      const job = yield* jobs.start({
        id: "bg_quick",
        type: "shell",
        title: "echo hello",
        metadata: { sessionID: sessionA, shellID: "sh_quick" },
        recovery: { kind: "shell", sessionID: sessionA, shellID: "sh_quick", command: "echo hello" },
        background: true,
        run: Effect.succeed("hello-bg"),
      })
      yield* jobs.background(job.id)
      const waited = yield* jobs.wait({ id: job.id, timeout: 2000 })
      expect(waited.timedOut).toBe(false)
      expect(waited.info?.status).toBe("completed")
      expect(waited.info?.output).toContain("hello-bg")
    }),
  )

  it.live("long job reports running then completes (incremental status)", () =>
    Effect.gen(function* () {
      const jobs = yield* Job.Service
      const gate = yield* Deferred.make<void>()
      const job = yield* jobs.start({
        id: "bg_long",
        type: "shell",
        title: "long",
        metadata: { sessionID: sessionA, shellID: "sh_long" },
        recovery: { kind: "shell", sessionID: sessionA, shellID: "sh_long", command: "sleep" },
        background: true,
        run: Deferred.await(gate).pipe(Effect.as("done-late")),
      })
      yield* jobs.background(job.id)

      const early = yield* jobs.wait({ id: job.id, timeout: 50 })
      expect(early.timedOut).toBe(true)
      expect(early.info?.status).toBe("running")
      expect((yield* jobs.get(job.id))?.status).toBe("running")

      yield* Deferred.succeed(gate, undefined)
      const done = yield* jobs.wait({ id: job.id, timeout: 2000 })
      expect(done.timedOut).toBe(false)
      expect(done.info?.status).toBe("completed")
      expect(done.info?.output).toContain("done-late")
    }),
  )

  it.live("two background jobs run in parallel", () =>
    Effect.gen(function* () {
      const jobs = yield* Job.Service
      const mk = (id: string) =>
        jobs.start({
          id,
          type: "shell",
          title: id,
          metadata: { sessionID: sessionA, shellID: id },
          recovery: { kind: "shell", sessionID: sessionA, shellID: id, command: id },
          background: true,
          run: waitMs(300).pipe(Effect.as(`ok:${id}`)),
        })

      const a = yield* mk("bg_parallel_a")
      const b = yield* mk("bg_parallel_b")
      yield* jobs.background(a.id)
      yield* jobs.background(b.id)

      const t0 = Date.now()
      const [ra, rb] = yield* Effect.all([
        jobs.wait({ id: a.id, timeout: 2000 }),
        jobs.wait({ id: b.id, timeout: 2000 }),
      ])
      const elapsed = Date.now() - t0

      expect(ra.info?.status).toBe("completed")
      expect(rb.info?.status).toBe("completed")
      expect(ra.info?.output).toBe("ok:bg_parallel_a")
      expect(rb.info?.output).toBe("ok:bg_parallel_b")
      expect(elapsed).toBeLessThan(1500)
    }),
  )

  it.live("error and cancel are real states", () =>
    Effect.gen(function* () {
      const jobs = yield* Job.Service

      const bad = yield* jobs.start({
        id: "bg_bad",
        type: "shell",
        title: "bad",
        metadata: { sessionID: sessionA, shellID: "sh_bad" },
        recovery: { kind: "shell", sessionID: sessionA, shellID: "sh_bad", command: "bad" },
        background: true,
        run: Effect.fail(new Error("exit 7: boom")),
      })
      yield* jobs.background(bad.id)
      const badRes = yield* jobs.wait({ id: bad.id, timeout: 2000 })
      expect(badRes.info?.status).toBe("error")
      expect(badRes.info?.error ?? "").toContain("exit 7")

      const gate = yield* Deferred.make<void>()
      const hanging = yield* jobs.start({
        id: "bg_cancel",
        type: "shell",
        title: "hang",
        metadata: { sessionID: sessionA, shellID: "sh_cancel" },
        recovery: { kind: "shell", sessionID: sessionA, shellID: "sh_cancel", command: "sleep" },
        background: true,
        run: Deferred.await(gate).pipe(Effect.as("never")),
      })
      yield* jobs.background(hanging.id)
      const cancelled = yield* jobs.cancel(hanging.id)
      expect(cancelled?.status).toBe("cancelled")
      expect((yield* jobs.get(hanging.id))?.status).toBe("cancelled")
    }),
  )

  it.live("lists by session and isolates sessions", () =>
    Effect.gen(function* () {
      const jobs = yield* Job.Service
      const mk = (id: string, sid: typeof sessionA) =>
        Effect.gen(function* () {
          const job = yield* jobs.start({
            id,
            type: "shell",
            title: id,
            metadata: { sessionID: sid, shellID: id },
            recovery: { kind: "shell", sessionID: sid, shellID: id, command: id },
            background: true,
            run: Effect.succeed("ok"),
          })
          yield* jobs.background(job.id)
          yield* jobs.wait({ id, timeout: 2000 })
          return job
        })

      const ja = yield* mk("bg_a", sessionA)
      const jb = yield* mk("bg_b", sessionB)

      const a = yield* SessionBackground.list(jobs, store, { sessionID: sessionA, descendants: false })
      const b = yield* SessionBackground.list(jobs, store, { sessionID: sessionB, descendants: false })
      expect(a.some((x) => x.id === ja.id)).toBe(true)
      expect(a.some((x) => x.id === jb.id)).toBe(false)
      expect(b.some((x) => x.id === jb.id)).toBe(true)
      expect(b.some((x) => x.id === ja.id)).toBe(false)
    }),
  )

  it.live("cleanup removes finished background row (notification-owned)", () =>
    Effect.gen(function* () {
      const jobs = yield* Job.Service
      const db = (yield* Database.Service).db
      const job = yield* jobs.start({
        id: "bg_cleanup",
        type: "shell",
        title: "cleanup",
        metadata: { sessionID: sessionA, shellID: "sh_cleanup" },
        recovery: { kind: "shell", sessionID: sessionA, shellID: "sh_cleanup", command: "echo cleanup" },
        background: true,
        run: Effect.succeed("done"),
      })
      yield* jobs.background(job.id)
      const done = yield* jobs.wait({ id: job.id, timeout: 2000 })
      expect(done.info?.status).toBe("completed")
      expect(done.info?.notificationID).toBeDefined()
      if (done.info?.notificationID) yield* jobs.deleteBackgroundRow(done.info.notificationID)
      const rows = yield* db.select().from(JobTable)
      expect(rows.some((r) => r.id === job.id)).toBe(false)
    }),
  )
})

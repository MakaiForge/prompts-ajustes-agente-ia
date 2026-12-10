export * as DnsTool from "./dns.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { promises as dns } from "node:dns"
import { Permission } from "../../permission.js"

export const name = "dns"

export const Input = Schema.Struct({
  action: Schema.Literals(["lookup", "resolve", "reverse", "mx", "txt", "cname", "ns", "srv"]).annotate({ description: "DNS queries. lookup: A/AAAA via OS; resolve: explicit A; reverse: IP to hostnames; mx/txt/cname/ns/srv: records." }),
  hostname: Schema.optional(Schema.String).annotate({ description: "Host to query (or IP for reverse)." }),
  record: Schema.optional(Schema.Literals(["A", "AAAA", "MX", "TXT", "CNAME", "NS", "SRV", "PTR"])).annotate({ description: "resolve: record type (default A)." }),
  server: Schema.optional(Schema.String).annotate({ description: "Optional DNS server (ip:port) for resolve." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  addresses: Schema.optional(Schema.Array(Schema.Struct({ address: Schema.String, family: Schema.Number }))),
  records: Schema.optional(Schema.Array(Schema.Unknown)),
  hostnames: Schema.optional(Schema.Array(Schema.String)),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

export const run = async (input: typeof Input.Type): Promise<Output> => {
  const h = input.hostname ?? ""
  if (!h) return { ok: false, error: "hostname required" }
  const resolver = input.server ? new dns.Resolver() : undefined
  if (resolver && input.server) resolver.setServers([input.server])
  try {
    switch (input.action) {
      case "lookup":
        return { ok: true, addresses: await dns.lookup(h, { all: true }) }
      case "resolve":
        return { ok: true, records: await (resolver ?? dns).resolve(h, (input.record ?? "A") as any) }
      case "reverse":
        return { ok: true, hostnames: await dns.reverse(h) }
      case "mx": return { ok: true, records: await dns.resolveMx(h) }
      case "txt": return { ok: true, records: await dns.resolveTxt(h) }
      case "cname": return { ok: true, records: await dns.resolveCname(h) }
      case "ns": return { ok: true, records: await dns.resolveNs(h) }
      case "srv": return { ok: true, records: await dns.resolveSrv(h) }
    }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

export const Plugin = {
  id: "opencode.tool.dns",
  effect: Effect.fn("DnsTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "DNS queries: lookup (OS resolver), resolve (A/AAAA/MX/TXT/... optionally via a specific server), reverse, and direct MX/TXT/CNAME/NS/SRV records.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run dns", error })),
                Effect.flatMap(() => Effect.promise(() => run(input))),
                Effect.map((result) => ({ output: result, content: result.ok ? JSON.stringify(result) : `dns error: ${result.error}`, metadata: { ok: result.ok } })),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}

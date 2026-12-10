export * as IpTool from "./ip.js"

import { ToolFailure } from "@opencode/ai/effect"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Effect, Schema } from "effect"
import { isIPv4, isIPv6 } from "node:net"
import { Permission } from "../../permission.js"

export const name = "ip"

export const Input = Schema.Struct({
  action: Schema.Literals(["parse", "cidr", "contain", "int", "format"]).annotate({ description: "parse: classify an address; cidr: network info; contain: is ip in cidr; int: ip <-> integer; format: integer to ip." }),
  ip: Schema.optional(Schema.String).annotate({ description: "IP address (v4 or v6)." }),
  cidr: Schema.optional(Schema.String).annotate({ description: "Network like 10.0.0.0/8 for cidr/contain." }),
  value: Schema.optional(Schema.Number).annotate({ description: "format: integer IPv4 to convert." }),
})

export const Output = Schema.Struct({
  ok: Schema.Boolean,
  version: Schema.optional(Schema.Number),
  isPrivate: Schema.optional(Schema.Boolean),
  network: Schema.optional(Schema.String),
  broadcast: Schema.optional(Schema.String),
  firstHost: Schema.optional(Schema.String),
  lastHost: Schema.optional(Schema.String),
  hosts: Schema.optional(Schema.Number),
  contains: Schema.optional(Schema.Boolean),
  integer: Schema.optional(Schema.Number),
  text: Schema.optional(Schema.String),
  error: Schema.optional(Schema.String),
})
export type Output = typeof Output.Type

const v4ToInt = (ip: string) => ip.split(".").reduce((acc, o) => acc * 256 + parseInt(o, 10), 0)
const intToV4 = (n: number) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join(".")

const isPrivate4 = (ip: string) => {
  const [a, b] = ip.split(".").map(Number)
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a === 127 || (a === 169 && b === 254)
}

export const run = (input: typeof Input.Type): Output => {
  if (input.action === "format") {
    if (input.value === undefined || input.value < 0 || input.value > 0xffffffff) return { ok: false, error: "value out of IPv4 range" }
    return { ok: true, text: intToV4(input.value >>> 0) }
  }
  const ip = input.ip ?? ""
  const v4 = isIPv4(ip)
  const v6 = isIPv6(ip)
  // cidr nao exige ip; as demais acoes exigem um IP valido.
  if (input.action !== "cidr" && !v4 && !v6) return { ok: false, error: "invalid IP: " + ip }
  if (input.action === "parse") return { ok: true, version: v4 ? 4 : 6, isPrivate: v4 ? isPrivate4(ip) : /^f[cd]|^fe80|^::1$/.test(ip) }
  if (input.action === "int") {
    if (!v4) return { ok: false, error: "int only for IPv4" }
    return { ok: true, integer: v4ToInt(ip) }
  }
  const cidr = input.cidr ?? ""
  const [net, bitsStr] = cidr.split("/")
  if (!isIPv4(net) || !/^\d+$/.test(bitsStr ?? "")) return { ok: false, error: "cidr must be IPv4 like 10.0.0.0/8" }
  const bits = parseInt(bitsStr, 10)
  if (bits < 0 || bits > 32) return { ok: false, error: "bits must be 0-32" }
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0
  const netInt = (v4ToInt(net) & mask) >>> 0
  const bcast = (netInt | (~mask >>> 0)) >>> 0
  if (input.action === "contain") {
    if (!v4) return { ok: false, error: "contain only for IPv4" }
    const i = v4ToInt(ip) >>> 0
    return { ok: true, contains: (i & mask) >>> 0 === netInt }
  }
  const hosts = bits >= 31 ? Math.pow(2, 32 - bits) : Math.pow(2, 32 - bits) - 2
  return { ok: true, network: intToV4(netInt), broadcast: intToV4(bcast), firstHost: intToV4(bits >= 31 ? netInt : netInt + 1), lastHost: intToV4(bits >= 31 ? bcast : bcast - 1), hosts }
}

export const Plugin = {
  id: "opencode.tool.ip",
  effect: Effect.fn("IpTool.Plugin")(function* (ctx: Context) {
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) => {
        editor.add({
          name,
          options: { codemode: true },
          description: "Work with IP addresses: classify (v4/v6, private), compute CIDR network/broadcast/host range, test containment, convert IPv4 to/from integer.",
          input: Input,
          output: Output,
          execute: (input, context) =>
            permission
              .assert({ action: name, resources: ["*"], save: ["*"], ...Permission.invocation(context) })
              .pipe(
                Effect.mapError((error) => new ToolFailure({ message: "Unable to run ip", error })),
                Effect.map(() => {
                  const result = run(input)
                  return { output: result, content: result.ok ? JSON.stringify(result) : `ip error: ${result.error}`, metadata: { ok: result.ok } }
                }),
              ),
        })
      })
      .pipe(Effect.orDie)
  }),
}

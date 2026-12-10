export * as OpenAiCompatibleSender from "./openai-compatible.js"

import type { Send } from "../runner.js"

/**
 * Builds a `Send` for any OpenAI-compatible endpoint: the Makai 2API, the
 * copilot bridge, a hosted gateway or a local server.
 *
 * Nothing machine-specific is baked in: the caller passes the URL, model and
 * key. The key is never logged; a failed response is shortened and scrubbed.
 */
export interface Options {
  /** Base URL including `/v1`, e.g. `http://127.0.0.1:8080/v1`. */
  readonly baseUrl: string
  readonly model: string
  readonly apiKey?: string
  /** Extra body fields (temperature, max_tokens...). */
  readonly extra?: Readonly<Record<string, unknown>>
}

export function make(options: Options): Send {
  const baseUrl = options.baseUrl.replace(/\/+$/, "")
  return async ({ prompt, model }) => {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(options.apiKey ? { authorization: `Bearer ${options.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: model ?? options.model,
        messages: [{ role: "user", content: prompt }],
        ...options.extra,
      }),
    })
    if (!response.ok) {
      const body = (await response.text()).slice(0, 300).replace(/[A-Za-z0-9_-]{20,}/g, "<redacted>")
      throw new Error(`${baseUrl}/chat/completions -> HTTP ${response.status}: ${body}`)
    }
    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>
    }
    const content = json.choices?.[0]?.message?.content
    if (typeof content === "string") return content
    if (Array.isArray(content)) return content.map((part) => part.text ?? "").join("")
    return ""
  }
}

/**
 * Reads the endpoint from the environment so the same sender works for any
 * model already configured in Makai:
 *   MAKAI_EVAL_BASE_URL  (e.g. http://127.0.0.1:8080/v1)
 *   MAKAI_EVAL_MODEL     (e.g. big-pickle)
 *   MAKAI_EVAL_API_KEY   (optional; never echoed)
 */
export function fromEnvironment(): Send {
  const baseUrl = process.env.MAKAI_EVAL_BASE_URL
  const model = process.env.MAKAI_EVAL_MODEL
  if (!baseUrl || !model)
    throw new Error("set MAKAI_EVAL_BASE_URL and MAKAI_EVAL_MODEL (e.g. http://127.0.0.1:8080/v1 and big-pickle)")
  return make({ baseUrl, model, apiKey: process.env.MAKAI_EVAL_API_KEY })
}

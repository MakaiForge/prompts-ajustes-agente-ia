export * as SourceControlPullRequest from "./pull-request.js"

import { execOrThrow } from "./command.js"
import type { Definition } from "./definition.js"
import type { Remote } from "./remote.js"

export interface OpenInput {
  readonly remote: Remote
  readonly definition: Definition
  readonly head: string
  readonly base: string
  readonly title: string
  readonly body?: string
  readonly draft?: boolean
  /** Directory used for `git push` (defaults to the caller's cwd). */
  readonly cwd?: string
}

export interface OpenResult {
  /** API endpoint that was called, useful for logs. */
  readonly endpoint: string
  /** URL of the created (or existing) pull request, when the API returns one. */
  readonly url?: string
  readonly number?: number
}

/** Reads the token from the environment; never logs it. */
function credential(definition: Definition): string {
  if (definition.credential.kind !== "env") throw new Error(`${definition.label}: configure a token in ${definition.credential.kind}`)
  const token = process.env[definition.credential.name]
  if (!token) throw new Error(`${definition.label}: set ${definition.credential.name} to open a pull request`)
  return token
}

async function request(url: string, init: RequestInit): Promise<Response> {
  const response = await fetch(url, init)
  if (!response.ok) {
    // The body can echo the token back on some providers, so only the status and a short, scrubbed message survive.
    const text = (await response.text()).slice(0, 400).replace(/[A-Za-z0-9_-]{20,}/g, "<redacted>")
    throw new Error(`${init.method ?? "GET"} ${url} -> HTTP ${response.status}: ${text}`)
  }
  return response
}

/** Pushes the branch, then opens the pull request through the provider's REST API. */
export async function open(input: OpenInput): Promise<OpenResult> {
  const token = credential(input.definition)
  const cwd = input.cwd
  await execOrThrow(["git", "push", "-u", "origin", `${input.head}:${input.head}`], { cwd })

  switch (input.definition.id) {
    case "github": {
      const url = `https://api.github.com/repos/${input.remote.owner}/${input.remote.name}/pulls`
      const response = await request(url, {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          accept: "application/vnd.github+json",
          "x-github-api-version": "2022-11-28",
          "content-type": "application/json",
          "user-agent": "makai",
        },
        body: JSON.stringify({ head: input.head, base: input.base, title: input.title, body: input.body, draft: input.draft }),
      })
      const json = (await response.json()) as { html_url?: string; number?: number }
      return { endpoint: url, url: json.html_url, number: json.number }
    }
    case "gitlab": {
      const project = encodeURIComponent(input.remote.path)
      const url = `https://${input.remote.host}/api/v4/projects/${project}/merge_requests`
      const response = await request(url, {
        method: "POST",
        headers: { "PRIVATE-TOKEN": token, "content-type": "application/json" },
        body: JSON.stringify({ source_branch: input.head, target_branch: input.base, title: input.title, description: input.body }),
      })
      const json = (await response.json()) as { web_url?: string; iid?: number }
      return { endpoint: url, url: json.web_url, number: json.iid }
    }
    case "bitbucket": {
      const url = `https://api.bitbucket.org/2.0/repositories/${input.remote.path}/pullrequests`
      const response = await request(url, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ source: { branch: { name: input.head } }, destination: { branch: { name: input.base } }, title: input.title, description: input.body }),
      })
      const json = (await response.json()) as { links?: { html?: { href?: string } }; id?: number }
      return { endpoint: url, url: json.links?.html?.href, number: json.id }
    }
    case "forgejo": {
      const url = `https://${input.remote.host}/api/v1/repos/${input.remote.path}/pulls`
      const response = await request(url, {
        method: "POST",
        headers: { authorization: `token ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ head: input.head, base: input.base, title: input.title, body: input.body }),
      })
      const json = (await response.json()) as { html_url?: string; number?: number }
      return { endpoint: url, url: json.html_url, number: json.number }
    }
    case "azure-devops": {
      const [org, project] = input.remote.path.split("/")
      const url = `https://dev.azure.com/${org}/${project}/_apis/git/repositories/${input.remote.name}/pullrequests?api-version=7.0`
      const response = await request(url, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ sourceRefName: `refs/heads/${input.head}`, targetRefName: `refs/heads/${input.base}`, title: input.title, description: input.body }),
      })
      const json = (await response.json()) as { pullRequestId?: number; _links?: { web?: { href?: string } } }
      return { endpoint: url, url: json._links?.web?.href, number: json.pullRequestId }
    }
    default:
      throw new Error(`no pull request support for ${input.definition.id}`)
  }
}

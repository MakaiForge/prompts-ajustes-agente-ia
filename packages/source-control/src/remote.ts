export * as SourceControlRemote from "./remote.js"

export type Forge = "github" | "gitlab" | "bitbucket" | "forgejo" | "azure-devops" | "unknown"

export interface Remote {
  readonly forge: Forge
  /** Full host, e.g. `github.com` or an enterprise host like `git.example.com`. */
  readonly host: string
  /** `owner/name` (GitHub/GitLab/Bitbucket/Forgejo) or `org/project/repo` (Azure DevOps). */
  readonly path: string
  readonly owner?: string
  readonly name?: string
  /** Rebuilt without credentials so it can be logged. */
  readonly webUrl: string
  /** Raw remote string with any embedded secret removed. */
  readonly sanitized: string
}

/** `git@host:path`, `ssh://git@host/path`, `https://[user[:token]@]host/path`, `git://host/path`. */
const patterns: readonly RegExp[] = [
  /^(?<scheme>https?|git|ssh):\/\/(?:(?<user>[^@\/]+)@)?(?<host>[^\/:]+)(?::\d+)?\/(?<path>.+?)\/?$/,
  /^(?:(?<user>[^@]+)@)?(?<host>[^:\/]+):(?<path>.+?)\/?$/,
]

export function parse(input: string): Remote | undefined {
  const trimmed = input.trim()
  const match = patterns.map((pattern) => pattern.exec(trimmed)).find((result) => result?.groups)
  const groups = match?.groups
  if (!groups?.host || !groups.path) return undefined
  const host = groups.host.toLowerCase()
  const path = groups.path.replace(/^\.\//, "").replace(/\.git$/, "")
  const forge = detectForge(host)
  const segments = path.split("/").filter(Boolean)
  const isAzure = forge === "azure-devops"
  const owner = segments[0]
  const name = isAzure ? segments.slice(1).join("/") : segments.slice(1).join("/")
  const webUrl = isAzure
    ? `https://dev.azure.com/${path}`
    : `https://${host}/${path}`
  const sanitized = isAzure ? `https://dev.azure.com/${path}` : `${groups.scheme ?? "ssh"}://${host}/${path}`
  return { forge, host, path, owner, name, webUrl, sanitized }
}

function detectForge(host: string): Forge {
  if (host.includes("github")) return "github"
  if (host.includes("gitlab")) return "gitlab"
  if (host.includes("bitbucket")) return "bitbucket"
  if (host.includes("dev.azure.com") || host.includes("visualstudio.com")) return "azure-devops"
  // Self-hosted Forgejo/Gitea/Codeberg share no host marker; the caller can override via config.
  if (host.includes("codeberg") || host.includes("forgejo") || host.includes("gitea")) return "forgejo"
  return "unknown"
}

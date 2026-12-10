export * as SourceControlDefinition from "./definition.js"

import type { Forge } from "./remote.js"

/** Where a provider keeps its credential. Never a literal token in a config file. */
export type CredentialSource =
  | { readonly kind: "env"; readonly name: string }
  | { readonly kind: "git-credential" }
  | { readonly kind: "gh-cli" }
  | { readonly kind: "none" }

export interface Definition {
  readonly id: Forge
  readonly label: string
  /** Hosts this provider claims by default; a user can add enterprise hosts in config. */
  readonly hosts: readonly string[]
  readonly credential: CredentialSource
  /** Whether `openPullRequest` can run for this provider with a token. */
  readonly pullRequest: boolean
}

export const github: Definition = {
  id: "github",
  label: "GitHub",
  hosts: ["github.com"],
  credential: { kind: "env", name: "GITHUB_TOKEN" },
  pullRequest: true,
}

export const gitlab: Definition = {
  id: "gitlab",
  label: "GitLab",
  hosts: ["gitlab.com"],
  credential: { kind: "env", name: "GITLAB_TOKEN" },
  pullRequest: true,
}

export const bitbucket: Definition = {
  id: "bitbucket",
  label: "Bitbucket",
  hosts: ["bitbucket.org"],
  credential: { kind: "env", name: "BITBUCKET_TOKEN" },
  pullRequest: true,
}

export const forgejo: Definition = {
  id: "forgejo",
  label: "Forgejo / Gitea / Codeberg",
  hosts: ["codeberg.org"],
  credential: { kind: "env", name: "FORGEJO_TOKEN" },
  pullRequest: true,
}

export const azureDevops: Definition = {
  id: "azure-devops",
  label: "Azure DevOps",
  hosts: ["dev.azure.com"],
  credential: { kind: "env", name: "AZURE_DEVOPS_TOKEN" },
  pullRequest: true,
}

export const all: readonly Definition[] = [github, gitlab, bitbucket, forgejo, azureDevops]

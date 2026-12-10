export * as SourceControlGitHub from "./index.js"

import type { Definition } from "../definition.js"
import { github } from "../definition.js"

/** The GitHub provider descriptor. API calls live in `../pull-request.ts`. */
export const definition: Definition = github

import type { Scenario } from "../src/scenario.js"

/**
 * Example scenario. Runs offline with the default echo sender:
 *   bun run eval:example
 */
const scenario: Scenario = {
  name: "echo reflects the prompt",
  prompt: "hello evals",
  tags: ["smoke"],
  checks: [
    { kind: "contains", value: "hello evals" },
    { kind: "matches", pattern: "^hello" },
    { kind: "not-contains", value: "error" },
  ],
}

export default scenario

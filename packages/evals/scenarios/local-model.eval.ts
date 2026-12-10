import type { Scenario } from "../src/scenario.js"

/**
 * Runs against a real local model through the OpenAI-compatible sender:
 *   MAKAI_EVAL_SEND=src/senders/local.ts \
 *   MAKAI_EVAL_BASE_URL=http://127.0.0.1:8080/v1 MAKAI_EVAL_MODEL=big-pickle \
 *   bun run src/cli.ts scenarios/local-model.eval.ts
 *
 * Checks are loose on purpose: models vary in wording, so they assert the fact,
 * not the phrasing.
 */
const scenarios: Scenario[] = [
  {
    name: "arithmetic",
    prompt: "Responda apenas com o número: quanto é 2 + 2?",
    tags: ["smoke"],
    checks: [{ kind: "contains", value: "4" }],
  },
  {
    name: "instruction following",
    prompt: "Responda apenas com a palavra OK em maiúsculas, nada mais.",
    tags: ["smoke"],
    checks: [{ kind: "contains", value: "OK" }, { kind: "not-contains", value: "erro" }],
  },
]

export default scenarios

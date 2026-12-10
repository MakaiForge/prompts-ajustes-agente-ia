import { fromEnvironment } from "./openai-compatible.js"

// Default export so the CLI can use it with MAKAI_EVAL_SEND=src/senders/local.ts
export default fromEnvironment()

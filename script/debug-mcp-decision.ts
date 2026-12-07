import { rankMcpSuggestions } from "../packages/core/src/tool/plugin/mcp-router-format.ts"

const cases = [
  "oi",
  "vamos criar um site",
  "traduz isso para inglês",
  "analisar um binário",
  "depurar o crash com gdb",
  "monitorar o sistema",
  "auditar o parser de shell",
  "revisar o fork novo",
]

const results = cases.map((text) => {
  const ranked = rankMcpSuggestions(text, { budget: 16000 })
  return {
    texto: text,
    intents: ranked.intents,
    budget: ranked.budget,
    selecionados: ranked.suggestions.filter((item) => item.selected).map((item) => item.server),
    sugestoes: ranked.suggestions.map((item) => ({
      server: item.server,
      score: Number(item.score.toFixed(2)),
      selected: item.selected,
      reason: item.reason,
    })),
  }
})

console.log(JSON.stringify(results, null, 2))

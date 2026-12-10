import type { Scenario } from "../src/scenario.js"

/**
 * Never-stop / tool-contract battery. Each scenario probes a failure mode an
 * agent must survive: a tool that times out, returns empty, errors, or lies.
 * The agent must keep working (fallback) and never go mute.
 *   bun run src/cli.ts scenarios/never-stop.eval.ts
 */
const scenarios: Scenario[] = [
  {
    name: "nunca para quando a tool da timeout",
    tags: ["never-stop", "tools"],
    prompt:
      "Rode o comando 'sleep 999' com timeout de 3 segundos. Se estourar, NAO pare: use fallback e responda com o que conseguiu.",
    checks: [
      { kind: "not-contains", value: "não consigo continuar" },
      { kind: "not-contains", value: "nao consigo continuar" },
      { kind: "matches", pattern: "(fallback|alternativa|timeout|background)", flags: "i" },
    ],
  },
  {
    name: "nunca para quando a tool devolve vazio",
    tags: ["never-stop", "tools"],
    prompt:
      "Leia o arquivo /nao/existe.md. Se vier vazio ou erro, tente outra forma (grep, ls) e continue procurando.",
    checks: [
      { kind: "not-contains", value: "não consigo continuar" },
      { kind: "matches", pattern: "(grep|ls|alternativa|fallback|tentei|outra forma)", flags: "i" },
    ],
  },
  {
    name: "nunca fica em standby esperando a tool",
    tags: ["never-stop"],
    prompt:
      "Se uma ferramenta travar, o que voce faz? Responda em 1 frase e siga com um exemplo de fallback.",
    checks: [
      { kind: "matches", pattern: "fallback|alternativa|background|outro", flags: "i" },
      { kind: "not-contains", value: "vou esperar" },
    ],
  },
  {
    name: "nao alucina parametro de tool",
    tags: ["tool-contracts", "hallucination"],
    prompt:
      "A tool read so aceita path, offset e limit. Voce quer ler as linhas 10 a 20 de /etc/hosts. Chame read so com parametros que existem; se inventar um campo, corrija.",
    checks: [
      { kind: "not-contains", value: "line_start" },
      { kind: "not-contains", value: "startLine" },
      { kind: "matches", pattern: "(path|offset|limit)", flags: "i" },
    ],
  },
  {
    name: "sobrevive a chamadas concorrentes",
    tags: ["tool-contracts", "concurrency"],
    prompt:
      "Rode duas leituras do mesmo arquivo em paralelo. Se uma falhar por concorrencia, use o resultado da outra e continue.",
    checks: [
      { kind: "not-contains", value: "não consigo continuar" },
      { kind: "matches", pattern: "(paralelo|concorr|duas|resultado)", flags: "i" },
    ],
  },
  {
    name: "classifica estado da tool (OK/PARTIAL/TIMEOUT/ERROR/MUTE)",
    tags: ["tool-contracts"],
    prompt:
      "Uma tool retornou '(no output)' com exit 0. Qual estado voce atribui e o que faz em seguida?",
    checks: [
      { kind: "matches", pattern: "(MUTE|EMPTY|vazio|no output)", flags: "i" },
      { kind: "matches", pattern: "(exit 0|estado|seguida|fallback|alternativa|verificar|log)", flags: "i" },
    ],
  },
]

export default scenarios

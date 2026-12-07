# Integração com o OpenCode — opencode.json

## Objetivo
Configurar o OpenCode para usar a ponte local como provider. Config custom via `provider` no `opencode.json` (global em `~/.config/opencode/opencode.json` ou por projeto). O OpenCode usa o SDK `@ai-sdk/openai-compatible` para qualquer API OpenAI-compatível.

## Conceitos-chave
- Provider custom: chave qualquer (ex.: `local`), `npm: "@ai-sdk/openai-compatible"`, `options.baseURL` apontando para a ponte.
- `models.<id>` deve casar com o `id` que a ponte retorna em `GET /v1/models` (ou com o `model` que a ponte aceita no request).
- `limit.context` no modelo DEVE bater com `--ctx-size`/`n_ctx` da ponte. Se passar, o OpenCode pode truncar/supor contexto maior do que o servidor tem → resposta cortada.
- `tool_call: true` é importante para modelos que suportam tool calling (Qwen3-Coder) — sem isso o agente não chama ferramentas.
- `reasoning: true` se o modelo for de raciocínio (Qwen3 emite pensamento).

## Como funciona

### Config completa (alvo desta máquina)
```jsonc
// ~/.config/opencode/opencode.json
{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "local": {
      "npm": "@ai-sdk/openai-compatible",
      "name": "Qwen3-Coder 30B (local)",
      "options": {
        "baseURL": "http://127.0.0.1:8000/v1"
      },
      "models": {
        "qwen3-coder-30b": {
          "name": "Qwen3-Coder 30B-A3B (local)",
          "tool_call": true,
          "reasoning": true,
          "limit": {
            "context": 65536,
            "output": 8192
          }
        }
      }
    }
  }
}
```

### Como verificar
1. Ponte rodando → `curl http://127.0.0.1:8000/v1/models` deve listar `qwen3-coder-30b`.
2. No OpenCode: comando `/models` deve mostrar `Qwen3-Coder 30B-A3B (local)`.
3. Primeiro teste com contexto pequeno: reduzir `limit.context` para 8192 e um `--ctx-size 8192` na ponte, confirmar tool calling, depois subir.

### Auth
Sem senha. Se o OpenCode pedir login, `opencode auth login` → "Other" → provider id `local` → chave qualquer (ex.: `local`). A ponte pode exigir `apiKey` via `options.apiKey` se quiser proteger.

### Importante — opções via providerOptions (bug conhecido)
Em algumas versões do OpenCode, `options` (baseURL/apiKey) não são repassadas ao `@ai-sdk/openai-compatible` por causa do `sdkKey()` em `transform.ts` (fallback para o namespace errado). Sintomas: `NotFoundError` / requests indo para URL errada / auth 401. Workaround:
- Usar provider-level `"api": "http://127.0.0.1:8000/v1"` em vez de `options.baseURL` (vira `model.api.url`).
- Ou patch local no opencode-src: adicionar `@ai-sdk/openai-compatible` ao switch `sdkKey()` retornando `"openai"`.

## Ideias reutilizáveis para MakaiCode
- Mesmo pattern de `opencode.json` serve para outros projetos (MakaiCode Forge, IAS) — cada projeto pode ter seu provider local próprio ou compartilhar o global.
- `limit.output: 8192` evita respostas gigantes que estouram o contexto na saída.

## O que NÃO se aplica
- Não usar `@ai-sdk/openai` (para `/v1/responses`) — a ponte expõe `/v1/chat/completions`, então é `@ai-sdk/openai-compatible`.
- Não configurar `num_ctx`/`num_ctx` — isso é coisa de Ollama. Aqui o contexto é definido no `--ctx-size`/`n_ctx` da ponte.
- Se o modelo não tiver tool_call, o agente não vai criar arquivos/rodar comandos — verificar `tool_call: true`.

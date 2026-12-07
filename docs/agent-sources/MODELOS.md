# Como plugar modelos no Makai/OpenCode

Fonte: `vendor/agent-sources/awesome-uncensored-coding-models/integrations.md` (seção OpenCode).
Nenhuma API key é versionada aqui.

Provider OpenAI-compatível no `opencode.json` (ou `.opencode/opencode.jsonc`):

```json
{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "muapi": {
      "npm": "@ai-sdk/openai-compatible",
      "name": "Muapi",
      "options": {
        "baseURL": "https://api.muapi.ai/v1",
        "apiKey": "{env:MUAPI_API_KEY}"
      },
      "models": {
        "qwen-3-8-27b-obliterated": { "name": "Qwen 3.8 27B Obliterated" }
      }
    }
  }
}
```

Passos:
1. Exporte a key no shell que inicia o Makai: `export MUAPI_API_KEY="..."`.
2. Troque o exemplo por um model ID vivo que suporte tool-calling (`tools: true`).
3. Rode `/models` e selecione o modelo.
4. O agente padrão continua sendo `unrestricted` (`default_agent`).

Observação: "uncensored" não é capacidade padronizada; avalie o model ID exato com a sua tarefa.
O serviço local `opencode2api` (porta 8080) já é o provider padrão deste fork.

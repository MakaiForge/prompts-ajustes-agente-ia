# Troubleshooting — Problemas Conhecidos e Soluções

## Objetivo
Resolver os problemas que normalmente aparecem ao rodar inferência local com llama.cpp como backend do OpenCode. Baseado em issues reais do Cline/OpenCode/llama.cpp e nas armadilhas de Ollama/LM Studio (que motivaram a escolha da ponte própria).

## Conceitos-chave
- **Ollama trunca contexto em 4096 por padrão** em máquinas com <24GB de VRAM → o modelo nunca vê a lista de tools → o agente "não cria arquivos" sem dar erro. **Evitar Ollama**.
- **Ollama não faz tool calling de forma confiável** (loops de JSON, perda de tool_calls em streaming thinking). Issues: Cline #10843, OpenCode #20995. **LM Studio também tem limitações** — por isso a ponte própria.
- **Contexto do OpenCode ≠ reset**: usa compaction (últimas 2 voltas preservadas, resto resumido pelo mesmo modelo). Não "zerar" a conversa para resolver lentidão.
- Modelo não couber → `-ngl auto` + KV quantizado + reduzir `ctx-size`.

## Como funciona (diagnóstico)

### 1. Agente não chama tools / não cria arquivos
- Verificar `tool_call: true` no `opencode.json` (modelo sem tool_call = agente passivo).
- Verificar que a ponte recebe `tools` no request (`POST /v1/chat/completions` com corpo contendo `tools`). Se não chegar, é config do provider.
- Testar tool calling direto na ponte: enviar 1 mensagem + 1 tool simples e ver se resposta tem `tool_calls`.
- Se o modelo não suporta: trocar para quant Unsloth (fix) ou `chat_format="chatml"`/`--jinja`.

### 2. Resposta truncada / cortada no meio
- **`limit.context` do opencode maior que `--ctx-size`/`n_ctx` da ponte** → modelo atinge o limite e para. Alinhar os dois.
- **`limit.output` pequeno** → resposta limitada em tokens de saída. Aumentar `output` (ex.: 8192) ou verificar `max_tokens`.
- Contexto estourando → OpenCode faz compaction, mas se o modelo local for lento, compactar demora. Reduzir o problema: contexto 64k bem dimensionado em vez de 128k.

### 3. Lento / travando / GPU não usada
- Confirmar que o build tem CUDA: `nvidia-smi` mostra processo da ponte. Se GPU 0%, checar `-ngl` (0 ou baixo demais), `CUDA_VISIBLE_DEVICES`.
- `--n-gpu-layers all` sem VRAM suficiente → OOM no prefill. Usar `auto`.
- `--threads` alto demais com 1 socket → contenção. Começar com 16.
- `--mlock --no-mmap` reduz swap/jitter em uso longo (a custo de carregamento mais lento).
- Trocar para `--flash-attn on` (big win em prefill).
- Ver `/metrics` (Prometheus) para achar gargalo.

### 4. OOM de VRAM
- Reduzir `--ctx-size` (KV cache é proporcional ao contexto) → mais impacto que `-ngl`.
- Reduzir `--n-gpu-layers` (resto vai pra CPU, mais lento mas roda).
- KV quantizado (`--cache-type-k q8_0 --cache-type-v q8_0`) corta pela metade o KV.
- Fechar SD WebUI/Project_QT (libera ~12GB VRAM) quando for usar a IA.

### 5. Tool calling com Qwen3 (formato / `enable_thinking`)
- Qwen3 emite raciocínio antes da resposta. Com `--chat_template_kwargs '{"enable_thinking": true}'` o modelo pensa e depois chama tool. Se o agente "fala mas não age", tentar desabilitar thinking para depurar (`enable_thinking: false`).
- Quants antigos de Qwen3-Coder (480B) precisam do `chat_template.jinja` novo (Unsloth). 30B-A3B já vem fixado.

### 6. Bug de provider custom no OpenCode (options não repassadas)
- Sintoma: `NotFoundError` ou requests indo para URL errada, apesar do config correto. Root cause: `sdkKey()` em `transform.ts` não mapeia `@ai-sdk/openai-compatible` → `"openai"`.
- Workaround: usar `"api": "http://127.0.0.1:8000/v1"` (provider-level) em vez de `options.baseURL`, ou patch no opencode-src.
- Após editar `opencode.json`: reiniciar o OpenCode (`/models` pode não pegar sem restart).

### 7. Download travando (HuggingFace XET)
- Usar `HF_HUB_ENABLE_HF_TRANSFER=1` + `pip install hf_transfer`. Se travar, baixar o arquivo .gguf direto via URL `resolve/...` com `wget -c` (retomável).

## Ideias reutilizáveis para MakaiCode
- Checklist "debug de agente local": tool_call? ctx alinhado? streaming? GPU ativa? — reutilizar em qualquer projeto.
- Rodar o mesmo modelo em modo CLI (`llama-cli`) para isolar se o problema é do modelo ou da ponte.

## O que NÃO se aplica
- Nada disso conserta problema de rede/API remota (é tudo local).
- Não é troubleshooting de geração de imagem (SD WebUI) — ver `sd-webui/`.
- Se o bug for do OpenCode em si (ex.: sdkKey), a solução é patch/upgrade do opencode, não da ponte.

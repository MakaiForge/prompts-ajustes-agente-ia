# Inferência Local com llama.cpp — Visão Geral

## Objetivo
Arquitetura para rodar um modelo de linguagem localmente como backend do OpenCode, sem serviços de terceiros. A ponte é feita com llama.cpp como biblioteca (`llama-cpp-python`) exposta via um app próprio (FastAPI) que fala `/v1/chat/completions` (API OpenAI-compatível). O OpenCode aponta para ela via provider custom `@ai-sdk/openai-compatible`.

## Conceitos-chave
- **Sem Ollama, sem LM Studio** (decisão do usuário): ambos têm limitações sérias com tool-calling agêntico. Motor próprio com llama.cpp.
- **Modelo escolhido**: Qwen3-Coder-30B-A3B (MoE, 3.3B ativos de 30.5B, contexto nativo 256k, GGUF Q4_K_M ~18.6GB).
- **Hardware**: RTX 3060 12GB (GA106 LHR) + Xeon E5-2698 v3 (16C/32T) + 62GB RAM; placa dual-socket com 1 CPU hoje, 2º CPU chegando (8 canais ~120GB/s, precisa `--numa`).
- **RAM offload obrigatório**: 30B-A3B não cabe na VRAM de 12GB inteiro; MoE carrega experts na RAM e usa a GPU para o prompt (prefill).
- **Contexto**: alvo 128k tokens nos densos 4B/9B e nas MoE 35B/30B; o 4B suporta 256k. O 80B fica em 32k porque o prefill de 128k passa de uma hora, não por falta de VRAM. `limit.context` no opencode.json deve bater com `--ctx-size` do servidor. Para os perfis medidos (8k/16k/32k/64k/128k por IA), ver `tokens-e-contexto.md`.
- **OpenCode faz compaction, não reset**: guarda as últimas 2 voltas e resume o resto com o mesmo modelo local.

## Como funciona (fluxo)
1. App FastAPI (Python) carrega o GGUF via `llama-cpp-python` com `n_gpu_layers` parcial.
2. Expõe `POST /v1/chat/completions` + streaming (SSE) + `GET /v1/models`.
3. `opencode.json` declara provider custom: `npm: "@ai-sdk/openai-compatible"`, `options.baseURL: http://127.0.0.1:8000/v1`.
4. OpenCode envia histórico + tool definitions; o app traduz para o chat format do Qwen3 e retorna tool_calls no formato OpenAI.
5. Compaction usa o mesmo endpoint local.

## Arquivos desta categoria
- `index.md` — esta visão geral
- `tokens-e-contexto.md` — perfil de contexto/saída por IA e orçamento de tokens (fonte: `packages/cli/src/local-ai.ts`)
- `interface-e-limites.md` — por que só uma IA sobe por vez, o que a interface lista (todas) × o que o motor serve (uma), limites por IA e os erros de carregar/conversar
- `llama-server-setup.md` — build/instalação do llama.cpp e uso do `llama-server` (alternativa à ponte própria)
- `llama-cpp-python-bridge.md` — a aplicação própria (FastAPI + llama-cpp-python)
- `opencode-integration.md` — config `opencode.json` (provider, limits, modelo)
- `model-qwen3-coder-30b.md` — modelo, quants, download, tool calling
- `performance-numa.md` — tokens/s, NUMA/dual-socket, orçamento de RAM e KV cache
- `troubleshooting.md` — problemas conhecidos e soluções

## Ideias reutilizáveis para MakaiCode
- Mesmo padrão de provider custom pode ser usado em qualquer app Electron/backend (MakaiCode Forge, IAS) para expor um LLM local.
- O pipeline de "bridge OpenAI-compatível" é reutilizável: healthcheck + `/v1/models` + streaming.

## O que NÃO se aplica
- Não é sobre geração de imagem (SD WebUI/Forge) — ver `ai-image-gen/` e `sd-webui/`.
- Não cobre APIs de nuvem (Anthropic/OpenAI) — só inferência local.
- Não usa Chroma/RAG/OpenWebUI: para agente de código o que importa é tool-calling confiável e contexto grande, não retrieval.

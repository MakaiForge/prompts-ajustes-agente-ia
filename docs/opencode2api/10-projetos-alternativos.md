# 10 - Projetos alternativos

Clones de referência vendorizados no repo em `docs/opencode2api/projetos/` (untracked; cada um mantém seu `.git`). São leitura/pesquisa — nenhuma implementação no fork.
Critério: fazem "serviço de IA -> API OpenAI-compatible local", como o 2API.

## Achados no GitHub (2026-12-07)
| Projeto | Faz o mesmo que o 2API? | Diferença |
|---|---|---|
| `NurMohammadDuari/opencode-loophole` | **Sim** (mesmo alvo: free tier do OpenCode, rotação de IP) | README diz "rotaciona IP"; precisa auditar no código se é IP real ou spoof de header |
| `piyush-tyagi-13/llm-keypool` | Parcial | pool de **chaves** (Groq, Cerebras, Mistral, Gemini...), rotação + 429, não de IP |
| `Ax1zz/nvidia-hub` | Parcial | pool de **chaves NVIDIA NIM** + proxy, gateway OpenAI-compatible |
| `ericc-ch/copilot-api` | Parcial | cota do GitHub Copilot (por conta); testado, funciona, mas 200 msg/dia no grátis |

## Conclusão
- O `opencode-loophole` é o único com o MESMO método (free tier por IP do OpenCode).
- Os outros dois são "pool de chaves", útil para vários provedores, mas não é rotação de IP.
- O `copilot-api` é limitado por conta, então rotação não ajuda - é o caso "ruim" para este objetivo.


## Análise do código (2026-12-07, clones em `projetos/`)

### opencode-loophole - o único com o MESMO método
- `zen-rotator.js` se diz "REAL reverse proxy" e "Rotates X-Real-IP", mas `randIp()` só gera um
  IP aleatório fake e o manda no header `x-real-ip`; `https.request` sai pelo IP real da máquina.
- Portanto a "rotação de IP" do README é **spoof de header**, NÃO troca de saída como o pool do 2API.
- O que ele realmente tem de útil: usa um **`opencode serve` local** como cliente oficial
  (`/session`, `/session/{id}/message`), mesma ideia do self-healing do 2API (parecer cliente oficial).
- Veredito: método conceitualmente igual, mas a parte de rotação é placebo; só funcionaria com um pool real.

### llm-keypool - parcial
- Faz pool e rotação de **chaves de API** (Groq, Cerebras, Mistral, OpenRouter, SambaNova, Google...),
  trata 429 com cooldown e expõe proxy OpenAI-compatible.
- Não é rotação de IP; é de credencial. Útil se você tem várias chaves grátis.

### nvidia-hub - parcial
- Gateway OpenAI-compatible para **NVIDIA NIM**: pool de chaves + proxy + streaming + dashboard.
- Mesmo caso: pool de chaves, não de IP.

### copilot-api - parcial (testado a fundo)
- Expõe a cota do GitHub Copilot (OpenAI + Anthropic). Funciona do Brasil (sem 403 de país),
  mas a cota é **por conta** (200 msg chat / 2000 completions no grátis), então rotação não ajuda.

## Quadro final
| Projeto | Parecido com 2API | Rotação de IP real? |
|---|---|---|
| opencode-loophole | alto (mesmo alvo, cliente oficial local) | **não** (header falso) |
| llm-keypool | médio (pool de chaves) | não (chaves) |
| nvidia-hub | médio (pool de chaves NIM) | não (chaves) |
| copilot-api | médio (cota de conta) | não (cota por conta) |
| **2API (bridge)** | - | **sim** (pool de proxies + túneis) |

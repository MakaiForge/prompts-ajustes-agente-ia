# Interface da IA local — uma por vez, o que aparece e qual é o limite

## Objetivo
Responder as perguntas que o dono faz ao tentar conversar com a IA que ele já tem
no disco: por que só uma sobe, por que a lista mostra todas, quantos tokens cada
uma recebe, onde isso se ajusta e por que o motor às vezes responde vazio ou
"encerra ao carregar".

## Conceitos-chave
- **Um motor, uma IA.** O `llama-server` ocupa a VRAM com os pesos de um modelo.
  Em 12 GB não cabem dois de 5,3 GB mais o desktop: ligar a segunda **desliga** a
  primeira (`ia model <id>` mata o PID antigo, espera a VRAM e sobe a nova).
- **A lista mostra todas, o motor serve uma.** `discover()` varre as pastas e
  grava todas em `provider.local.models`; o seletor de modelos (`/models`) lista
  todas as descobertas. Só a ativa responde — as outras aparecem para trocar.
- **A web UI do próprio llama.cpp não é um seletor.** O `llama-server` sobe com
  um `-m` e a página dele em `http://127.0.0.1:8080` conversa só com esse modelo.
  Quem lista várias IAs é o MakaiCode; trocar de IA reinicia o motor.
- **Contexto é janela total**, não entrada + saída: prompt, ferramentas, histórico,
  saída reservada e margem dividem o mesmo número.
- **A saída é teto, não meta.** Modelo de raciocínio gasta o teto em
  `reasoning_content` e devolve `content: ""` com `finish_reason: length` — por
  isso o motor sobe com `--reasoning-budget 0` por padrão.
- **Nada disso é fixo no código do dono.** Perfil, contexto e saída por IA vão no
  `local-ai.json` e são preservados quando as pastas são re-varridas.

## Como funciona (fluxo)

1. `/ia-add <pasta>` → `discover()` acha os `.gguf`, grava caminho, `mmproj` e
   qual é principal; a mesma varredura descobre o motor
   (`<pasta>/../llama.cpp/build-{cuda,vulkan,rocm,sycl}/bin/llama-server`) e grava
   em `local-ai.json`.
2. `syncProvider()` reescreve `provider.local` no `makaicode.json` com
   `api: http://127.0.0.1:<porta>/v1`, todos os `models` e o `limit` de cada um.
3. `/modelos` (ou `/ia`, que lista só as locais) → escolher a IA na lista chama
   `start()`, que desliga o motor anterior e sobe o novo com `-c <contexto>`,
   KV `q8_0`, flash-attn, `--parallel 1` e a receita do modelo. Se a IA escolhida
   já é a ativa, o motor não é reiniciado.
4. A sessão lê `provider.local` e conversa em `/v1/chat/completions`.
   `/ia-modelo <id>` continua como atalho avançado para ligar pelo id.

## Limites aplicados (padrão do produto)

| Perfil | Contexto | Saída máxima | Quando é escolhido |
| --- | --- | --- | --- |
| `leve` | 8192 | 2048 | pesos acima de ~9,5 GiB |
| `inicial` | 16384 | 4096 | pesos entre 7,5 e 9,5 GiB |
| `amplo` | 32768 | 8192 | pesos até 7,5 GiB e as duas principais (MoE com `--n-cpu-moe`) |

Além do contexto, o mesmo perfil aplica ao agente:

- `tool_calls_per_step` 4 e até 50 passos por tarefa;
- saída de ferramenta de 2000 linhas / 50 KiB, mantendo a cauda;
- resumo completo no Compaction (não corta o começo do histórico);
- `--parallel 1`: uma geração por vez, inclusive resumo e título.

Override, por IA, sem editar JSON:

```bash
makaicode ia profile <id> --profile inicial
makaicode ia profile <id> --context 12288 --output 3072
```

Na TUI: `/ia-config <id> [--profile …] [--context N] [--output N]`. Se a IA está
ativa, o comando avisa que é preciso reiniciá-la com `/ia-modelo <id>` (ou
escolher outra em `/modelos`/`/ia` e voltar) para aplicar o novo `-c` — o
servidor não muda de janela em execução.

## O que conferir na máquina

```bash
makaicode ia check    # motor achado + pastas
makaicode ia list     # todas as IAs, com ctx e saída de cada uma
makaicode ia limits   # limites por IA (contexto, saída, chamadas, passos)
makaicode ia status   # qual está no ar, PID, porta, saúde
makaicode ia off      # derruba e libera a VRAM
```

Prova de que o motor entrega texto (não thinking):

```bash
curl -sS http://127.0.0.1:8080/v1/chat/completions -H 'Content-Type: application/json' \
  -d '{"model":"Qwen3.5-9B-Q4_K_M","messages":[{"role":"user","content":"Responda apenas: OK"}],"max_tokens":64}'
```

Resposta saudável: `content` preenchido e `finish_reason: "stop"`. Se vier
`content: ""` com `finish_reason: "length"`, o orçamento foi gasto em raciocínio —
suba com `MAKAICODE_IA_THINKING=1` só quando quiser thinking, e com saída maior.

## Erros conhecidos e a causa

- **"Motor encerrou ao carregar"** — o caminho do `.gguf` não existe mais (modelo
  apagado/movido) ou o `llama-server` não foi achado. `ia check` e `ia list`
  mostram o caminho gravado; `/ia-add` na pasta certa corrige os dois.
- **Resposta vazia** — modelo de raciocínio gastando todo o `max_tokens` em
  `reasoning_content`. O motor já sobe com `--reasoning-budget 0`; com thinking
  ligado (`MAKAICODE_IA_THINKING=1`) reserve saída maior ou aceite `content` vazio
  quando o teto acabar.
- **"não cabe na VRAM"** — outro processo segurando a GPU (um servidor de teste
  antigo) ou perfil grande demais; `ia off`, `nvidia-smi`, e um perfil menor.
- **Só uma IA por vez** — não é limitação da interface, é a VRAM. Duas IAs de
  5,3 GB não cabem em 12 GB com o desktop usando ~2,4 GB.

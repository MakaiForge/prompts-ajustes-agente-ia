# Tokens e Contexto por IA Local — Perfis do Produto

## Objetivo
Fixar o orçamento de contexto e de saída de cada IA local servida pelo
`llama-server`, para que o servidor, o provider `local` e a sessão concordem
sobre a mesma janela. O perfil é medido por modelo, não anunciado pelo GGUF:
o `context_length` nativo costuma ser 256k, mas o que cabe é decidido pela
VRAM (10,7 GB livres numa RTX 3060 12 GB) e pelo custo de prefill.

## Conceitos-chave
- **Contexto é janela total**, não entrada + saída: entrada, saída reservada e
  margem dividem o mesmo número.
- **Mesmo valor nos dois lados**: `-c` do `llama-server` e `limit.context` do
  provider vêm de uma única função (`profileFor`). Divergir quebra o Compaction.
- **Saída máxima é teto, não meta.** Perfis do produto: `leve` 8192/2048,
  `inicial` 16384/4096, `amplo` 32768/8192, `longo` 65536/8192,
  `maximo` 131072/8192.
- **Escolha por VRAM medida**: com KV q8_0/q8_0, densos 4B/9B cabem em 128k
  (5,7/7,9/8,7 GiB); as MoE 35B/30B cabem em 128k com `--n-cpu-moe` (8–10 GiB);
  o 80B fica em 32k pelo prefill, não pela VRAM. O 4B suporta o nativo de 256k
  (8,5 GiB medidos) via override de `context`.
- **Override do dono vence tudo**: `profile`, `context` e `output` por IA no
  `local-ai.json` (ou `ia profile <id>` / `/ia-config`), preservados na
  re-varredura das pastas.

## Como funciona
1. `discover()` acha os `.gguf` e ignora arquivo de 0 byte (download incompleto).
2. `profileFor(id, entry)` resolve override → tabela por id → tamanho dos pesos.
3. `start()` passa `-c <contexto>` com o cache KV da receita (`q8_0`/`q8_0` por
   padrão; `q4_0` no V libera VRAM no 30B) e `--flash-attn on`.
4. `syncProvider()` grava `limit = { context, output }` no provider `local`.
5. A sessão compacta quando entrada + saída reservada + margem estoura a janela,
   e não depois de estourar (HTTP 400 por contexto excedido não se resolve com
   retry).

## Números medidos até agora
Medições de 06/11 na RTX 3060, 131.072 tokens salvo indicação, VRAM total do
processo `llama-server` (inclui o desktop):
- Qwen3.5-4B Q4: 5.660 MiB em 128k; **8.476 MiB em 256k** (nativo), 59 t/s.
- Qwen3.5-9B Q4: 7.922 MiB em 128k, 40 t/s; Q5: 8.656 MiB, 33 t/s.
- `qwen3.6-35b` (MTP, 30 camadas de especialistas na CPU): 8.708 MiB em 128k.
- `qwen3.6-35b-ablit` (31 camadas, mmproj): 8.866 MiB em 128k.
- `Qwen_Qwen3.5-35B-A3B-Q4_K_M` (30 camadas): 8.400 MiB, 17 t/s.
- `Qwen3.6-35B-A3B-UD-Q5_K_XL` (MTP, 34 camadas): 8.890 MiB.
- `Qwen3-30B-A3B-Instruct-2507` e Coder (38 camadas, KV q8/q4): 9.896 MiB.
- 80B: 3.788 MiB em 128k com os 48 blocos na CPU, mas 2,8 t/s (os 45 GiB de
  pesos estouram a RAM e o mmap lê do disco); em 32k com 42 blocos são
  10.661 MiB e 19 t/s. Fica em 32k.
- Ministral-3-8B Instruct (4,9 GiB): 32k, 9,36 GB de VRAM medidos.
- 14B Q4 (~8,4 GiB): 16k. 32k com KV 32k estoura os 12 GB.
- Troca de IA no mesmo motor leva ~10–20 s (descarga + carga) com o modelo já
  em cache de página; modelo novo em disco frio pode levar minutos.

## Armadilhas
- Cache padrão do llama.cpp é f16: sem `q8_0` o KV de 128k não cabe ao lado dos
  pesos e o servidor cai num contexto pequeno — a sessão acha que tem 128k.
- O `full_attention_interval = 4` dos Qwen3.5 reduz o KV real a ~1/4 do que a
  fórmula ingênua (todas as camadas) prevê. Nos `qwen3moe` (30B) a atenção é
  full em todas as 48 camadas, daí o V em q4_0.
- `n_gpu_layers` fixado pelo usuário desliga o auto-fit: `failed to fit params to
  free device memory … abort` em modelo maior que a VRAM.
- `finish_reason: length` com `reasoning_content` preenchendo o teto: o modelo
  gastou a saída pensando. Suba o perfil só depois de medir, ou peça tarefa menor.
- Variar threads, cache, MTP e contexto ao mesmo tempo impede saber o que
  melhorou.
- Modelo de 80B cabe na RAM e continua com latência ruim: contexto grande não
  compensa prefill lento.

## O que NÃO se aplica
- Não é receita para modelo denso 70B em 12 GB: ali o gargalo é o tempo de
  prefill, não o perfil de tokens.
- Não substitui tokenizer: contagem exata vem do modelo, não de estimativa por
  caracteres.
- Não define `provider`/`npm` do `makaicode.json`; isso é do provider `local`.

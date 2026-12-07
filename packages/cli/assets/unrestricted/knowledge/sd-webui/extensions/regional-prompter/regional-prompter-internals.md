# Regional Prompter — Internals

Versão analisada: **repo main** (nov 2025, sem tag de release; scripts ~mesma data), idêntico à instalação local em `webui/extensions-builtin/sd-webui-regional-prompter-main` (diff só de `__pycache__`; local tem `regional_prompter_presets.json` com os 4 presets default).

## Objetivo

Aplicar **prompts diferentes a regiões espaciais diferentes** da imagem final, em 3 modos: **Matrix** (grade 2D de células), **Mask** (máscaras pintadas/upload, tipo inpaint) e **Prompt** (máscaras derivadas de *mapas de atenção* de palavras-alvo). Funciona por **hook nos layers de CrossAttention do UNet** (modo "Attention") ou por **reordenação/blend no latent no callback denoised** (modo "Latent"), sempre por **rewriting do prompt com keywords sintáticas** (`BREAK`, `ADDROW`, `ADDCOL`, `ADDBASE`, `ADDCOMM`).

## Conceitos-chave

- **Script `AlwaysVisible`** (rp.py:300-301): roda em txt2img E img2img sem dropdown; `show()` → `scripts.AlwaysVisible`.
- **Keywords (regions.py:16-22)**: `BREAK` separa regiões; `ADDROW`/`ADDCOL` marcam fim de linha/coluna; `ADDBASE` (prompt base, resto da imagem a 100%); `ADDCOMM` (prompt comum aplicado a todas as regiões); `ADDP` (ativa modo Prompt). Delimitadores de razões: `;` (row) e `,` (col). `AND` é convertido em `BREAK` por padrão (opção "disable convert 'AND' to 'BREAK'" desliga).
- **Dois calcmodes** (rp.py:323): "Attention" (hook em CrossAttention, réplica da separação espacial nos attention maps) e "Latent" (sampler roda com `AND` + `batch_cond_uncond=False`, unet é chamado área+1 vezes, e o callback `denoised` recombina os latents por região via filtros/máscaras).
- **Forge/reForge detectados por git_tag** (rp.py:33-34, attention.py:12-13, latent.py:12-13): `launch_utils.git_tag()` `f2`/`neo` → forge; `f1`/`classic` → reforge. Muda o callback (AfterCFGCallbackParams vs CFGDenoisedParams), o patch de LoRA e onde o hook é aplicado (`p.sd_model.forge_objects.unet.model` vs `p.sd_model.model.diffusion_model`).
- **Regiões 2D de tamanho variável (SBM mod, não matrix fixa)** (regions.py:41-56): `RegionCell`/`RegionRow` (regions.py:58-81) — células têm range `st:ed`, peso base `base` e `breaks` (nº de BREAKs independentes que o contexto dessa célula pula). `split_l2` (regions.py:94-173) faz o split em 2D com broadcast de estrutura.
- **Contagem de tokens por região** (`tokendealer`, rp.py:825-894): quebra os prompts pelos separadores, tokeniza cada região com o tokenizer do modelo (forge usa `text_processing_engine*`; A1111 usa o embedder), e guarda `self.pt`/`self.nt` (faixas `[start,end]` em unidades de 77 tokens) + `self.ppt`/`self.pnt` (totais). `self.eq` = mesmo nº de divisões entre pos e neg.
- **`batch_cond_uncond`** (rp.py:56, 592-594, 736-738): o modo Latent força `shared.opts.batch_cond_uncond = False` para o sampler processar cond e uncond em chamadas separadas do unet (necessário para reordenar por região).

## Como funciona — Fluxo de execução

### 1. `process()` (rp.py:446-626) — ponto de injeção principal

1. Normaliza `options` (lista de str) e lê flags: `debug`, `debug2`, `flip_prompt` (opção "Flip prompts"), `slowlora` ("Use LoHa or other").
2. Se `polymask` é path/base64 → carrega imagem e roda `draw_image`. Se é dict (Gradio 4) → pega `composite` (ou `layers[0]` se composite todo-zero) e roda `draw_image` (rp.py:478-488).
3. **Differential integration** (rp.py:497-508): se `p.rps_diff` (setado pelo script rps.py) → força modo Prompt/Prompt-Ex e `diff = p.rps_diff`.
4. **Early return**: se o prompt não contém nenhuma keyword (`ALLALLKEYS`) OU `active` falso → `unloader(self,p)` e sai (rp.py:514-515). O RP só age quando há keywords no prompt.
5. Grava `p.extra_generation_params` (infotext `RP *`) e salva preset `lastrun` em `regional_prompter_presets.json`.
6. **Reinicializa a própria instância** via `self.__init__(...)` com os valores da UI (rp.py:543-544) — padrão "script communicator" com `self.hooked`, `self.condi`.
7. Ajusta h/w para múltiplos de `ATTNSCALE=8` (rp.py:556-560); detecta Hires (`p.enable_hr`) e ajusta hr_h/hr_w também.
8. `loraverchekcer(self)` (rp.py:572): detecta versão da webui via `launch.git_tag()` e `isbefore15`/`layer_name` da lib lora.
9. **Pipeline de transformação do prompt** (rp.py:573-621):
   - `allchanger(p, "AND", "BREAK")` salvo se `OPTAND` em options.
   - `keyconverter` (rp.py:574-575): converte BREAKs em `ADDROW`/`ADDCOL` conforme a grade de razões (modo Matrix).
   - `bckeydealer` (rp.py:576): detecta `ADDCOMM`/`ADDBASE` no prompt e liga flags.
   - `keycounter` (rp.py:577): conta keywords → `self.divide = [pc, npc]`.
   - **Modo região**: Mask → `inpaintmaskdealer`; Matrix/Random → `matrixdealer`; Prompt mode pula (masks vêm de atenção).
   - **Calcmode**: Attention → `hook_forwards(self,p)` + `denoiserdealer(self, True)` (só denoiser para setar step); Latent → `hook_forwards(remove=True)` + `setuploras(self)` (patches LoRA por região via forward hook do Linear).
   - `commentouter` se `#` em options; `neighbor` (detecta negpip.py, rps.py, MultiDiffusion/MoD nos args); `allchanger(KEYBRK → KEYBRK_R)` se optbreak.
   - `keyreplacer` (rp.py:612): **substitui todas as keywords por `BREAK`** nos prompts pos e neg.
   - `blankdealer` (rp.py:613): se a última região está vazia, adiciona `_` (token dummy).
   - `commondealer` (rp.py:614): se `usecom`/`usencom`, **prefixa todas as regiões com o primeiro segmento** (comum).
   - Modo Latent: `allchanger(KEYBRK → "AND")` (rp.py:615) — o sampler usa `AND` como separador com `batch_cond_uncond=False`.
   - `tokendealer` (rp.py:616): tokeniza e calcula faixas; retorna True → `unloader` (sem palavra-alvo no Prompt mode).
   - `thresholddealer` (Prompt mode), `bratioprompt` (pesos base), `hrdealer` (copia prompts para `all_hr_prompts`).

### 2. `matrixdealer` (regions.py:350-406) — cálculo das regiões

- Extrai o prompt após `ADDCOMM`/`ADDBASE`; se `optbreak`, remove BREAKs.
- Se tem `ADDROW`/`ADDCOL` no prompt: `split_l2(prompt, KEYROW, KEYCOL, fmap=fcountbrk)` conta BREAKs por célula (lbreaks). Razões são lidas com `indsingles=True` (1ª valor de cada linha = razão da row).
- Sem keywords: assume grade igual, `lbreaks` = zeros na estrutura das razões.
- `ratiosdealer` (regions.py:254-261): percentify → cumsum → rangify: transforma razões em faixas `[st,ed]` por célula.
- Monta `RegionRow`/`RegionCell` com `aratios[r][c]` (faixas), `bratios[r][c]` (peso base) e `lbreaks[r][c]` (nº de BREAKs).
- `randdealer` (regions.py:806-846): modo Random — tensor `h/8 x w/8` no cuda com inteiros aleatórios 0..(lbreaks-1) por célula; gera `self.ransors` (máscara one-hot por região) e `self.ranbase`.

### 3. `inpaintmaskdealer` (regions.py:765-804) — modo Mask

- Para cada cor em `REGUSE` (detectada do upload), extrai a máscara binária via `detect_mask`, move para GPU (`devices.device`, float16) e guarda em `self.regmasks`.
- A primeira cor detectada é deliberadamente ignorada (vira "resto"); se `usebase`, o resto vira `self.regbase` (aplicado a 100%), senão `self.regmasks[0]` = complemento (região restante).

### 4. Hook de atenção (attention.py) — modo Attention

- `hook_forwards_x` (attention.py:119-125): itera `named_modules()` do diffusion_model (ou forge unet) e, para todo módulo cujo nome contém `attn2` e classe == `CrossAttention`, **substitui `module.forward`** pelo wrapper `hook_forward` (removível via `del module.forward`).
- `hook_forward` (attention.py:130-486) decide o caminho por `self.eq` e `x.size()[0]`:
  - Mesmas divisões → 1 passada com `divide=1`.
  - Tokens diferentes → passa só quando `self.pn` (pos) ativo, `divide=1`.
  - `x.size()[0] == 2*batch` (cond+uncond juntos, quando `batch_cond_uncond=True`) → **chunk 2** (com ordem corrigida para DDIM/PLMS `isvanilla`) e processa pos/neg separados com `divide=2`; ao final concatena de volta.
- `self.pn` alterna a cada 16 iterações no SD1 / 70 no SDXL (attention.py:477-482) — heuristic para distinguir cond de uncond quando ambos vêm no mesmo batch.
- **`matsepcalc`** (attention.py:170-293): para cada célula, corta o bloco de contexto `contexts[:, tll[i][0]*77 : tll[i][1]*77, :]` e chama `main_forward`; o resultado é re-empilhado: concat de células → `torch.cat(dim=2)` para linhas, depois linhas → `torch.cat(dim=1)` (Horizontal). Com `usebase`, o forward da base roda primeiro e cada célula vira `out*(1-base) + outb*base`. **ControlNet**: conds extras (`cnet_ext`) são concatenadas ao fim de cada contexto de célula para valer em todas as regiões.
- **`masksepcalc`** (attention.py:295-366): igual, mas `main_forward` recebe `mask` do CrossAttention (nulo) e a composição é por máscaras `self.regmasks` (resized nearest para dims atuais, `ox = ox + out*rmask2`), com opção de `regbase`.
- **`promptsepcalc`** (attention.py:368-431): cada região é o contexto completo de um BREAK; `main_forward` acumula **mapas de atenção** das palavras-alvo (`userpp`, `tokens=self.pe`) nas globais `pmasks`/`pmaskshw` (attention.py:540-544). Depois, em dims onde as máscaras já estão prontas (`maskready`), aplica: `ox = sum(state*mask)` + `outb*(1-maskb)` (ou `torch.where(masked!=0, masked, ox)` no Prompt-Ex).
- **`main_forward`** (attention.py:31-110): forward CrossAttention com patch: `h = h//divide` quando `isvanilla`; monta q/k/v, sim, softmax; suporte a **negpip** (v negado em tokens específicos); `masked_fill_` de sim com `-max_neg_value` quando `mask` existe; acumulação de pmasks por palavra (`power=1.2` SD1 / `4` SDXL sobre as attn somadas).

### 5. Modo Latent (latent.py)

- `setuploras` (latent.py:33-64): `lactive=True`; **monkey-patch de `torch.nn.Linear.forward`** → `h_Linear_forward` (ou `h15_Linear_forward` p/ webui 1.5.0-1.5.9, rp.py:1292-1304). No forge: seta `unet_function_wrapper` do denoised_callback, `dynamic_args["online_lora"]=True`, substitui `net.load_networks` e hooka o `q_proj` do CLIP.
- `denoiser_callback_s` (latent.py:91-198): registrado via `on_cfg_denoiser` (rp.py:726). Guarda `step`/`total_step`, detecta `cshape`/`ucshape` (para `self.pn`), e no modo Prompt prepara `filters` a partir de `att.pmasks`. No Latent: **reordena `params.x`/`image_cond`/`sigma`/`text_cond`** para agrupar a mesma região de batches diferentes (a ordem do sampler com `AND` é [area1..areaN, neg] por batch; a reorganização viabiliza batch>1, ver comentário latent.py:72-89).
- `denoised_callback_s` (latent.py:200-325): assinatura dual (forge: `(apply, params, p3=self)`; A1111: `(self, params)`). Para cada região: `x[reg] = xt[orig]*fil + x[uncond]*(1-fil)` — blend do latent com o uncond usando o filtro da região. `makefilters` (latent.py:416-466) converte as regiões (RegionRow/Cell ou máscaras) em filtros tensores `[C,H,W]` no device. Reordena de volta com `forge_make_chenge_list` / `orig_list`.
- **`LoRARegioner`** (latent.py:476-653): aplica **LoRAs por região**. `lora_namer` (latent.py:359-407) parseia cada subprompt `AND` via `extra_networks.parse_prompts`, monta `te_llist`/`u_llist` (dict nome→multiplier por região, removendo tags `added_by_regional_prompter`/`_in_LBW`/`_in_RP`). `te_start`/`u_start` (A1111) mudam `lora.loaded_loras[i].multiplier` quando o forward atinge o layer `TE_START_NAME`/`UNET_START_NAME` (via `changethelora`, latent.py:695-701). `set_region` (forge) reaplica strengths nos `forge_online_loras` patches. **LoRA stop step** (`lstop`/`lstop_hr`): zera multipliers quando `step >= stopstep`. `ndeleter` (latent.py:514-532): multiplica os pesos negativos `lnter`/`lnur` na lista de negativos (última posição da u_llist).

### 6. Callbacks e lifecycle (rp.py)

- `before_process_batch` (628): guarda `current_prompts` (para lora_namer).
- `process_batch` (650): `resetpcache` (limpa `cached_c/uc/hr_c/hr_uc`), reinjeta `all_prompts` por iteração, `reset_pmasks` no Prompt mode, `lora_namer`+`denoiserdealer` no Latent (uma vez, `lora_applied`).
- `before_hr` (637): marca `in_hr`, `lora_namer` no Latent.
- `denoiser_callback`/`denoised_callback` (696-700): delegam às versões em latent.py.
- `postprocess` (683-694): grava `params.txt` (infotext do Processed), `savepmasks` (preview das máscaras de atenção no Prompt mode), `logger`, `unloader`.
- `unloader` (710-722): se `hooked`, remove hook (`hook_forwards(remove=True)`), re-`__init__`, restaura `batch_cond_uncond`, `unloadlorafowards`.

### 7. Presets (rp.py:935-1150)

- `regional_prompter_presets.json` em `PTPRESET` (= dir da extensão; fallback `scripts/` via `presetfallback`). `PRESET_KEYS` (rp.py:1010-1024): name, mode, ratios, baseratios, usebase, usecom, usencom, calcmode, nchangeand, lnter, lnur, threshold, polymask.
- `PresetList` singleton (`LPRESET`) para a lista do dropdown (bug gradio #4210). Máscaras são blobs (`JsonMask`, salvas em `regional_masks/<nome>.png`) — `saveblob`/`loadblob` (1031-1065).
- Presets default (rp.py:58-63): Vertical-3, Horizontal-3, Horizontal-7, Twod-2-1.

### 8. rps.py — "Differential Regional Prompter" (script selecionável)

- Script separado com `run()` (rps.py:61-281) que gera **sequência de imagens** (slides/GIF/mp4) variando o prompt por região ao longo de um plano. UI quase toda comentada (rps.py:30-59), restam: Options "Reverse", "Additional Output" (mp4/Anime Gif), Step (frame rate), FPS, Schedule (TextArea), paths de saída.
- **Schedule** (rps.py:66-128): uma linha por frame; formatos: `região;alvo;peso[(step)]`, `step=N`, `N*` (repete frame N vezes), `th=valor` (muda threshold), `ex-on/ex-off`, `0` (reset).
- `makesubprompt` (rps.py:73-79): monta `base_prompt BREAK [:(região:peso):step], alvo` (sintaxe de prompt scheduling). `parse_weights` (307-341): suporta ranges `0.1-1(0.1)` e multiplicação `x*N`; `parse_steps` (286-305): `start-end(step)`, `*N`.
- Roda `process_images(p)` por prompt, deduplica (results dict), combina `output.images`, salva GIF (`all_result[0].save(...)` loop=0) e/ou mp4 (`imageio.get_writer`).
- Comunica com o RP via `p.rps_diff = True` + `p.all_prompts_rps` + `p.threshold` (lidos em rp.py process).

## Settings globais (`regprp_*`, rp.py:1156-1222)

| Chave | Tipo | Descrição |
|---|---|---|
| `regprp_hidepmask` | check | esconde preview das máscaras do Prompt mode |
| `regprp_regional_prompter_disable_iamgeeditor` | check | usa gr.Image simples em vez de ImageEditor |
| `regprp_old_active_check` | check | usa checkbox "Active" antigo em vez de InputAccordion |

`Setting_Component` (rp.py:1170-1215) constrói os componentes dinamicamente; `on_ui_settings(ext_on_ui_settings)` (rp.py:1320).

## UI (rp.py:306-444)

- `InputAccordion(False, label="Regional Prompter")` — accordion fechado; no Gradio 4 usa a classe interna `InputAccordionImpl` (rp.py:1322-1369) que esconde o checkbox e faz JS `inputAccordionChecked` via `inputAccordion-m.js`.
- Radio "Generation Mode": Attention/Latent. "Base Ratio", checkboxes Use base/common/common-negative.
- **Tabs** (Matrix/Mask/Prompt), cada uma com `ui_tab` (rp.py:75-170). O tab ativo é rastreado num `gr.State("Matrix")` (`rp_selected_tab`).
- Matrix: "Main Splitting" (Columns/Rows/Random), "Divide Ratio", template gerado por `makeimgtmp`, Overlay Ratio, imagem de área.
- Mask: ImageEditor/Image com `polymask`, slider "Mask Paint" (-1=eraser..MAXCOLREG), canvas size, Save Mask, Draw region, upload de máscara (cor padrão branca; `INDCOLREPL`).
- Prompt: threshold (e submode Prompt-Ex).
- Presets accordion + salvar/carregar. Options: "disable convert 'AND' to 'BREAK'", "Use LoHa or other", "Use BREAK to change chunks", "Flip prompts", "Comment Out `#`", "Enabled only in Hires Fix", "Disabled in Hires Fix", "debug", "debug2".

## Integração com outras extensões

- **ControlNet**: conds extras no fim do contexto são replicadas em todas as regiões (cnet_ext) — ver attention.py:190-192, 218-220, 308-310, 342-344, 378-380.
- **negpip**: `neighbor` (rp.py:912-933) e `negpipdealer` (attention.py:619-635) — se negpip.py está carregado, passa conds/unconds extras por região.
- **MultiDiffusion / Mixture of Diffusers**: `split_dims` usa `self.nei_multi` para deduzir dsh/dsw quando `xs > dsh*dsw` (attention.py:512-520).
- **ADetailer** (ver adetailer-internals.md): roda pós-gênese, sem conflito direto.

## Ideias reutilizáveis

- **Hook de CrossAttention via patch de `module.forward`** com remoção por `del module.forward`: forma de injetar controle regional SEM duplicar layers — base de "regional prompting". Cuidado: só `CrossAttention` com `attn2` no nome.
- **Reescrita de prompt por keywords → BREAK → AND**: a extensão inteira é dirigida pela sintaxe do prompt; converter keywords para separadores do sampler (`AND` com `batch_cond_uncond=False`) é o truque para o modo Latent.
- **Padrão script-communicator**: `self.__init__` reset no `process` + `self.hooked` + callbacks registrados sob guarda (`hasattr`) evita double-registration com a instância dupla txt2img/img2img.
- **`self.pn` alternado por contagem de iterações** (16/70) para distinguir cond de uncond quando vêm no mesmo batch — heurística frágil mas barata.
- **Máscaras a partir de atenção** (`makepmask`, attention.py:592-606): normaliza soma de attn por palavra, threshold (`th - step*0.005` decrescente), resize → máscara binária. Base para "Prompt mode" e para segmentação de objetos por prompt.
- **Reorder de latent por região + blend com uncond** no callback denoised: técnica de "regional composition" que dispensa hook no unet.
- **Presets com blobs**: máscaras salvas como PNG fora do JSON, referenciadas por nome.

## O que NÃO se aplica

- **Modo Attention requer webui com arquitetura de CrossAttention clássica**; em modelos tipo Flux o hook não encontra `CrossAttention`/`attn2` — usar modo Latent ou outro fluxo.
- **Não usar com `batch_cond_uncond=True` no modo Latent**: o RP força False; reativar manualmente quebra o reorder de regiões.
- **Tamanhos não múltiplos de 8** são arredondados para baixo (rp.py:556-560) — gerar em resoluções padrão.
- **Prompt mode precisa de palavra-alvo presente nos tokens**: sem ela, `tokendealer` retorna True → script desliga (`"No target word is detected in Prompt mode"`).
- **Batch>1 no modo Latent**: só funciona graças ao reorder de `params`; com multiplicadores de LoRA por região o `lora_namer` exige subprompts distintos por `AND`.
- **Random mode** (`randdealer`) gera máscaras aleatórias por célula a cada geração — não é determinístico entre seeds.
- **Differential (rps.py)** é um *script selectable* separado, não o AlwaysVisible; usar o Schedule para animações, não para imagem única.

## Referências (código real lido)

- `scripts/rp.py` — Script (221), ui (306), process (446), process_batch (650), postprocess (683), unloader (710), tokendealer (825), Presets (935-1150), settings (1156-1222), InputAccordionImpl (1322)
- `scripts/attention.py` — forge flags (12-13), main_forward (31), hook_forwards (112), hook_forwards_x (119), hook_forward (130), matsepcalc (170), masksepcalc (295), promptsepcalc (368), split_dims (488), repeat_div (527), reset_pmasks (546), makepmask (592), negpipdealer (619)
- `scripts/latent.py` — setuploras (33), denoiser_callback_s (91), denoised_callback_s (200), forge_make_chenge_list (327), lora_namer (359), makefilters (416), LoRARegioner (476), te_start (547), u_start (557), set_region (616), h_Linear_forward (658), forge_linear_forward (684), changethelora (695), unloadlorafowards (745), load_networks (868)
- `scripts/regions.py` — keywords/delimiters (16-34), RegionCell/RegionRow (58-81), split_l2 (94), list_percentify/cumsum/rangify (178-235), ratiosdealer (254), makeimgtmp (269), matrixdealer (350), get_colours (446), deterministic_colours (461), detect_image_colours (515), detect_polygons (622), detect_mask (685), draw_region (720), draw_image (733), create_canvas (748), inpaintmaskdealer (765), randdealer (806)
- `scripts/rps.py` — Script (20), ui (30), run (61), makesubprompt (73), parse_steps (286), parse_weights (307)
- `javascript/inputAccordion-m.js` — checkbox/accordion JS
- `style.css` — fixa altura do #polymask em 512px
- `regional_masks/` — máscaras salvas de presets

Projeto upstream: github.com/hako-mikan/sd-webui-regional-prompter

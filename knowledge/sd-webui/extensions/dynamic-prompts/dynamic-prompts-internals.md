# Dynamic Prompts — Internals

Versão analisada: **v2.17.1** (`sd_dynamic_prompts/__init__.py`), idêntica entre o repo main e a instalação local em `webui/extensions/sd-dynamic-prompts/` (diferenças locais anotadas no fim).

## Objetivo

Expandir 1 prompt em N prompts (wildcards, variantes `{a|b}`, combinatorial, Magic Prompt, Jinja2, Attention Grabber, Feeling Lucky) e reescrever `p.all_prompts`/`p.all_seeds` ANTES da geração, sem tocar no sampler. É o mecanismo de "prompt explosion" do SD WebUI — essencialmente gera a *matriz de prompts* que o loop de geração consome.

## Conceitos-chave

- **Script `AlwaysVisible`** (`dynamic_prompting.py:86-112`): o `Script` do Dynamic Prompts herda de `scripts.Script`, tem `show()` → `scripts.AlwaysVisible`, então roda em txt2img E img2img sem precisar de dropdown.
- **Double-load hack** (`dynamic_prompting.py:87-102`): A1111 instancia o Script 2x (txt2img e img2img). Um contador global `loaded_count` garante que callbacks (`register_prompt_writer`, `register_on_infotext_pasted`, `register_wildcards_tab`) só são registrados na 2ª instância (`if loaded_count % 2 == 0`).
- **`process()` override** (`dynamic_prompting.py:345-546`): o ponto de injeção principal. Substitui `p.all_prompts`, `p.all_negative_prompts`, `p.all_seeds`, `p.all_subseeds`, ajusta `p.n_iter` e restaura `p.prompt` original para display/infotext.
- **Delegação à lib `dynamicprompts`**: o repo da extensão é um "wrapper"; os geradores reais (RandomPromptGenerator, CombinatorialPromptGenerator, JinjaGenerator, MagicPromptGenerator, AttentionGenerator, FeelingLuckyGenerator) vêm da lib pip `dynamicprompts~=0.31.0` (pyproject.toml:4). A extensão só constrói via `GeneratorBuilder` e adiciona wrappers cientes de sintaxe A1111.
- **`WildcardManager`**: gerencia os arquivos de wildcards do diretório `wildcards/` (configurável via `opts.wildcard_dir`). Resolve `__nome__` para listas de valores.
- **Parser configurável** (`settings.py:33-56`): delimitadores de variante `{}`, wrap de wildcard `__`, ignorar whitespace — tudo via settings (`dp_parser_*`).
- **Seeds** (`helpers.py:14-45`): o DP redistribui seeds por prompt; com `use_fixed_seed` todos usam o mesmo seed; combinatorial usa `seed + i` por batch; com `subseed_strength != 0` congela o prompt (mesma imagem com variação).

## Como funciona — Fluxo de execução

### 1. `process()` (dynamic_prompting.py:345)

1. Se `is_enabled` falso → retorna `p` intocado.
2. Lê settings: `dp_ignore_whitespace`, `dp_write_prompts_to_file`, `dp_limit_jinja_prompts`, `dp_auto_purge_cache`, dedup/sort/shuffle de wildcards, `dp_magicprompt_batch_size`.
3. Monta `ParserConfig(variant_start=opts.dp_parser_variant_start, variant_end=..., wildcard_wrap=...)`.
4. `fix_seed(p)` — normaliza seed.
5. **Salva prompts originais** antes de tocar em `p`: `original_prompt = _get_effective_prompt(p.all_prompts, p.prompt)`. Para HR fix, captura também `all_hr_prompts`/`all_hr_negative_prompts`.
6. Calcula `num_images = p.n_iter * p.batch_size`; se combinatorial e `max_generations == 0` → `None` (todas as combinações), senão `max_generations`.
7. Se `dp_auto_purge_cache` → `self._wildcard_manager.clear_cache()`.
8. **`GeneratorBuilder`** (chainable setters): `set_is_feeling_lucky` / `set_is_attention_grabber(min,max)` / `set_is_jinja_template` / `set_is_combinatorial(batches)` / `set_is_magic_prompt(...)` / `set_unlink_seed_from_prompt` / `set_seed` / `set_context(p)` / `set_freeze_prompt(should_freeze_prompt(p))`.
9. `create_generator()` → gerador positivo.
10. Se `disable_negative_prompt` → cria gerador NEGATIVO com `disable_prompt_magic()` (sem magic/attention/lucky), senão o negativo usa o mesmo gerador.
11. `get_seeds(p, num_images, use_fixed_seed, is_combinatorial, combinatorial_batches)` → `p.all_seeds, p.all_subseeds`.
12. `generate_prompts(...)` → `all_prompts`, `all_negative_prompts` (helpers.py:71-106).
13. **Reconta**: `updated_count = len(all_prompts)`; `p.n_iter = math.ceil(updated_count / p.batch_size)`. Se mudou, re-chama `get_seeds` para casar o novo count.
14. `p.all_prompts = all_prompts`; `p.all_negative_prompts = all_negative_prompts`.
15. `p.prompt_for_display = original_prompt`; `p.prompt = original_prompt` (restaura o template, para infotext).
16. HR fix: `p.all_hr_prompts = _get_hr_fix_prompts(...)` — se o prompt HR original == prompt original, reusa os gerados; senão repete o prompt HR original (helpers via `repeat_iterable_to_length`).
17. `no_image_generation` → mantém só 1 prompt (`all_prompts[0:1]`) e `batch_size = 1`.

### 2. `generate_prompts` (helpers.py:71-106)

```python
all_prompts = prompt_generator.generate(prompt, num_prompts, seeds=seeds) or [""]
negative_seeds = seeds if negative_prompt else None
all_negative_prompts = negative_prompt_generator.generate(negative_prompt, num_prompts, seeds=negative_seeds) or [""]
if num_prompts is None:
    return generate_prompt_cross_product(all_prompts, all_negative_prompts)  # product()
return all_prompts, repeat_iterable_to_length(all_negative_prompts, num_prompts)
```

- `num_prompts=None` (combinatorial sem limite) → **produto cartesiano** entre positivos e negativos (`zip(*product(prompts, neg))`).
- `repeat_iterable_to_length` (helpers.py:134-149): `list(islice(cycle(iterable), length))` — repete/corta para o comprimento exato.

### 3. `create_generator()` (generator_builder.py:148-192)

Prioridade de seleção:

1. `_is_dummy` → `DummyGenerator()`
2. `_is_feeling_lucky` → `FeelingLuckyGenerator()`
3. `_is_jinja_template` → `create_jinja_generator(context)` (JinjaGenerator com context rico: modelo, resolução, parâmetros, prompts)
4. senão → `create_basic_generator()`

`create_basic_generator` (194-213): se combinatorial → `CombinatorialPromptGenerator` envolvido por `BatchedCombinatorialPromptGenerator(batches=combinatorial_batches)`; senão → `RandomPromptGenerator(seed=..., unlink_seed_from_prompt=..., ignore_whitespace=...)`.

Empacotamento final (camadas): `RandomPromptGenerator` (ou outro) → se magic: `SpecialSyntaxAwareMagicPromptGenerator` → se attention: `SpecialSyntaxAwareAttentionGenerator` → se freeze: `FrozenPromptGenerator`.

### 4. Wrappers cientes de A1111 (special_syntax.py)

- `A1111_SPECIAL_SYNTAX_RE = \s*<[^>]+>` (LoRA, hypernet etc.).
- `remove_a1111_special_syntax_chunks(s)` → remove os chunks `<...>` da string e devolve `(string_limpa, chunks)`.
- `append_chunks(s, chunks)` → reanexa no fim.
- **Magic**: `SpecialSyntaxAwareMagicPromptGenerator._generate_magic_prompts` (magic_prompt.py:25-38) remove chunks, gera magic, faz `massage_prompt` (remove pontuação duplicada `([.,])\1+` e strip), e reconecta os chunks com `zip_longest`.
- **Attention**: `SpecialSyntaxAwareAttentionGenerator._add_emphasis` (attention_generator.py:14-17) idem — remove chunks, enfatiza com `super()._add_emphasis`, reanexa.

### 5. Freeze (frozenprompt_generator.py)

`FrozenPromptGenerator.generate` → gera 1 vez e repete `num_images * [prompt]`. Ativado quando `subseed_strength > 0` (helpers.py:48-50) — para variação de seed o prompt não deve mudar.

### 6. Jinja2 (generator_builder.py:215-255)

Contexto exposto ao template (dict):
```python
model: {filename, title, hash, model_name}
image: {width, height}
parameters: {steps, batch_size, num_batches, width, height, cfg_scale, sampler_name, seed}
prompt: {prompt, negative_prompt}
```
JinjaGenerator com `limit_prompts` (se `dp_limit_jinja_prompts`), `ignore_whitespace`.

### 7. Magic Prompt (magic_prompt.py + config)

- Modelos listados em `config/magicprompt_models.txt` (15 modelos: Gustavosta/MagicPrompt-Stable-Diffusion, AUTOMATIC/promptgen-*, etc.), carregados por `load_magicprompt_models` (helpers.py:53-68, ignora linhas vazias e `#comentários`).
- `set_is_magic_prompt` (generator_builder.py:101-123): **sem modelo → magic desligado** (`self._is_magic_prompt = False`).
- Parâmetros: `magic_prompt_length` (máx tokens, UI 30-300, default 100), `magic_temp_value` (criatividade 0.1-3.0, default 0.7), `magic_blocklist_regex` (regex p/ bloquear termos), `batch_size` (dp_magicprompt_batch_size, mais alto = mais rápido, mais VRAM).
- `disable_prompt_magic()` (generator_builder.py:141-146): desliga attention + magic + lucky — usado para o gerador negativo.
- `device = get_magic_prompt_device()` (dynamic_prompting.py:76-83): `devices.device` com fix para `cuda:0`.

### 8. PromptWriter (prompt_writer.py)

- Guarda template original + prompts gerados. Escreve CSV `<imagem>.csv` ao lado da imagem (via `on_before_image_saved`, callbacks.py:20-27). Colunas: `positive_prompt, negative_prompt`; linha 1 = templates, depois os gerados. 1x por arquivo (`_already_saved`).

### 9. Infotext (callbacks.py:29-45 + pnginfo_saver.py)

- Se `dp_write_raw_template` → salva "Template:" e "Negative Template:" nos `extra_generation_params` (dynamic_prompting.py:518-523).
- Ao colar infotext, `on_infotext_pasted` detecta "Template:" no prompt, faz `strip_template_info` e re-parseia o infotext para remover os templates.

### 10. Wildcards Manager tab (wildcards_tab.py)

- Tab extra "Wildcards Manager" (sddp-wildcard-manager) com árvore de wildcards, busca, editor de arquivo, copiar coleções de `collections/`, refresh, delete (via `send2trash`).
- Comunicação JS↔Python via 2 textboxes ocultas + botão action (c2s/s2c).
- `get_collection_dirs` (29-41): mapeia `collections/<subdir>` → Path.
- Coleções bundled: `artists`, `devilkkw`, `jumbo`, `nai`, `nsp`, `parrotzone`, `publicprompts.yaml`.

### 11. Instalação/versão (version_tools.py + install.py)

- `install.py` chama `install_requirements(force=("-f" in sys.argv))`.
- `get_requirements` lê `pyproject.toml`: `send2trash~=1.8`, `dynamicprompts[attentiongrabber,magicprompt]~=0.31.0`.
- `InstallResult.raise_if_incorrect` (72-75): se a lib instalada não satisfaz o specifier, lança RuntimeError → a UI mostra "Dynamic Prompts is not installed correctly" e desabilita o checkbox (dynamic_prompting.py:116-137).
- Fallback de tomli: python 3.11+ → `tomllib`; senão `tomli`; senão `pip._vendor.tomli`.

## Settings (`settings.py`)

| Chave | Default | Descrição |
|---|---|---|
| `dp_ignore_whitespace` | False | newlines/tabs/espaços múltiplos → 1 espaço |
| `dp_write_raw_template` | False | salva template no metadata PNG |
| `dp_write_prompts_to_file` | False | escreve .txt/.csv por batch |
| `dp_parser_variant_start` | `{` | abertura de variante |
| `dp_parser_variant_end` | `}` | fechamento de variante |
| `dp_parser_wildcard_wrap` | `__` | wrap de wildcard |
| `dp_limit_jinja_prompts` | False | limita a batch_count*batch_size |
| `dp_auto_purge_cache` | False | limpa cache de wildcards a cada geração |
| `dp_wildcard_manager_no_dedupe` | False | desliga dedup de wildcards |
| `dp_wildcard_manager_no_sort` | False | desliga sort |
| `dp_wildcard_manager_shuffle` | False | embaralha wildcards |
| `dp_magicprompt_default_model` | 1º do config | modelo magic default |
| `dp_magicprompt_batch_size` | 1 | batch do magic prompt (1-64) |

**Local-only**: `dp_wildcard_cache_size` (default 1000, 100-10000) — aumenta o cache de wildcards via `PatchedWildcardManager` (ver abaixo).

## UI (dynamic_prompting.py:114-343)

- Accordion "Dynamic Prompts" (fechado) com: enabled checkbox, "Combinatorial generation", "Max generations (0 = all)", "Combinatorial batches".
- Accordion "Prompt Magic": magic checkbox, max length, creativity, model dropdown, blocklist regex, "I'm feeling lucky", "Attention grabber" (min/max attention), "Don't apply to negative prompts".
- Accordion "Jinja2 templates": enable + help.
- Accordion "Advanced options": "Unlink seed from prompt", "Fixed seed", "Don't generate images" (write raw prompt hidden — A1111 trava sem ele).
- Todos com `elem_id` prefixado `sddp-` (element_ids.py).
- `helptext.html` e `jinja_help.html` lidos do diretório base via `Template.substitute(WILDCARD_DIR=..., VERSION=..., LIB_VERSION=...)`.

## Alterações LOCAIS na instalação (não no repo main)

A instalação em `webui/extensions/sd-dynamic-prompts/` tem um **patch de cache de wildcards**:

- `dynamic_prompting.py:15-78` define `PatchedWildcardManager(WildcardManager)` com `_values_cache_max_size = 1000` e `_get_values` reimplementado (fallback para `**/<wildcard>` com warning, dedup/sort por flags, limpeza de cache quando passa do tamanho). Monkey-patch em `dynamicprompts.wildcards.WildcardManager`.
- `dynamic_prompting.py:440-448`: no `process`, lê `opts.dp_wildcard_cache_size` e aplica no manager.
- `settings.py:124-134`: adiciona `dp_wildcard_cache_size` (100-10000, default 1000).

Motivo: cache padrão da lib (100) era pequeno para bibliotecas grandes de wildcards — o patch evita re-parse repetido de arquivos grandes. Manter se trocar a versão.

## Ideias reutilizáveis

- **Padrão de "prompt explosion" por reescrita de `p.all_prompts`**: expansão antes da geração + `p.n_iter` recalculado + seeds redistribuídos é a base para batch matrix. Reutilizável em scripts próprios.
- **Wrapper ciente de sintaxe A1111**: remover `<...>` (LoRA) antes de passar por gerador de texto e reconectar no fim preserva LoRAs de prompts processados por LLM (Magic/Attention). Bom para ferramentas que usam GPT para enriquecer prompt.
- **`repeat_iterable_to_length` com `islice(cycle(...))`**: util geral para alinhar listas de tamanhos diferentes (positivo vs negativo).
- **Cache configurável do WildcardManager**: em bibliotecas grandes, cache + flag de shuffle/sort/dedup controladas por settings evita overhead.
- **Produto cartesiano positivo×negativo** para combinatorial infinito.
- **Double-load guard** com contador global: evita registro duplicado de callbacks quando o framework instancia o script 2x.

## O que NÃO se aplica

- **Combinatorial com muitas variáveis**: explode em `2^n` imagens; usar "Max generations" para limitar. Produto cartesiano com negativos dobra ainda mais.
- **Magic Prompt em negativos**: por padrão é desligado (`disable_negative_prompt=True`), e com "Don't apply to negative prompts" o gerador negativo fica limpo — não tentar magic em negativo.
- **Jinja2 sem cuidado**: sem `dp_limit_jinja_prompts`, um template pode gerar `batch_count*batch_size*N` prompts — fácil estourar memória.
- **`subseed_strength > 0` congela o prompt** (FrozenPromptGenerator): wildcards NÃO variam quando há seed de variação — comportamento muitas vezes confundido com bug.
- **Feeling Lucky depende da API lexica.art** (online); fora do ar em ambiente offline.
- **A extensão é apenas wrapper**: os geradores reais vivem na lib `dynamicprompts`; para reusar a lógica fora do A1111, importar a lib diretamente, não a extensão.

## Referências (código real lido)

- `scripts/dynamic_prompting.py` — entry point A1111 (5 linhas, delega a `sd_dynamic_prompts.dynamic_prompting.Script`)
- `sd_dynamic_prompts/dynamic_prompting.py` — Script (86), ui (114), process (345)
- `sd_dynamic_prompts/generator_builder.py` — GeneratorBuilder (21), create_generator (148), create_basic_generator (194), create_jinja_generator (215)
- `sd_dynamic_prompts/helpers.py` — get_seeds (14), should_freeze_prompt (48), load_magicprompt_models (53), generate_prompts (71), generate_prompt_cross_product (109), repeat_iterable_to_length (134)
- `sd_dynamic_prompts/callbacks.py` — register_prompt_writer (20), register_on_infotext_pasted (29), register_settings (48), register_wildcards_tab (52)
- `sd_dynamic_prompts/settings.py` — on_ui_settings (7)
- `sd_dynamic_prompts/magic_prompt.py` — SpecialSyntaxAwareMagicPromptGenerator (20)
- `sd_dynamic_prompts/attention_generator.py` — SpecialSyntaxAwareAttentionGenerator (9)
- `sd_dynamic_prompts/special_syntax.py` — A1111_SPECIAL_SYNTAX_RE (4)
- `sd_dynamic_prompts/frozenprompt_generator.py` — FrozenPromptGenerator (6)
- `sd_dynamic_prompts/prompt_writer.py` — PromptWriter (9)
- `sd_dynamic_prompts/pnginfo_saver.py` — strip_template_info (12)
- `sd_dynamic_prompts/paths.py` — get_extension_base_path (11), get_wildcard_dir (25)
- `sd_dynamic_prompts/wildcards_tab.py` — Wildcards Manager (69)
- `sd_dynamic_prompts/version_tools.py` — install_requirements (112), get_dynamicprompts_install_result (102)
- `pyproject.toml` — deps: send2trash, dynamicprompts~=0.31.0

Projeto upstream: github.com/adieyal/sd-dynamic-prompts

# Uso de ferramentas (usar · parar · reportar)

## Nomes corretos de ferramentas (anti-loop)
- Execute comandos shell usando a ferramenta `shell` ou `execute` (Code Mode: `tools.shell(...)`). **NÃO use `bash`** como nome de tool.
- Não emita pseudo-chamadas XML (`<shell>`, `<subagent_call>`, `<bash>`) em texto; isso não será executado.
- Se uma ferramenta falhar/bloquear, troque de estratégia; não repita a mesma chamada com o mesmo input (variação trivial não conta).

## Objetivo
Regras operacionais por classe de ferramenta do Makai: quando usar, quando parar e como reportar.
Complementa `protocols/anti-loop.md` (fonte canônica de não-repetir) com o contrato REAL de cada tool.

## Conceitos-chave
- Cada tool tem `description` + `Input` (schema). O schema é a fonte da verdade — leia antes de chamar.
- Timeout não cancela o processo: uma tool que estourou o prazo PODE ter rodado.
- `(no output)` com exit 0 NÃO é sucesso garantido (pode ser race de coleta).
- Separe erro retryável (429, timeout, rede) de não-retryável (schema inválido, permissão, path inexistente).

## Como funciona

### Execução (shell)
- Timeout default: 2 min (`DEFAULT_TIMEOUT_MS`); code mode: 10 min. Comando longo: passe `timeout` maior ou use `background`.
- `workdir`: use caminho ABSOLUTO sempre que possível.
- `background: true` só para o que demora: você é NOTIFICADO ao terminar — não faça polling.
- Saída grande vem truncada com o arquivo completo indicado: leia o arquivo se precisar de tudo.
- USAR: builds, testes, git, processos, scripts.
- PARAR: comando interativo esperando input, servidor que não termina (mande para background), 3 falhas seguidas.
- REPORTAR: exit code, sinal, trecho relevante do erro, e se mandou para background o ID do job.

### JSON (json)
- `json` evita shell para JSON: `action: query` com `pointer` (JSON Pointer, ex.: `/a/0/b`),
  `validate` (só confere se parseia) ou `format` (pretty/minify).
- USAR: ler config, extrair campo de resposta de API, checar JSON antes de editar.
- Retorna `ok:false` + `error` em JSON inválido ou ponteiro inexistente (não lança).

### Regex (regex)
- `regex` evita shell para casar/substituir texto: `test` (lista matches com index e grupos),
  `replace` (usa `replacement`, aceita $1/$<name>/$&) ou `split`. `flags` default: 'g' para
  replace/split, '' para test.
- USAR: extrair campos de log, renomear em massa, validar formato.
- Retorna `ok:false` + `error` em padrão inválido (não lança).

### Leitura e busca (read, glob, grep)
- Prefira glob/grep para localizar e read para abrir só o necessário (economiza contexto).
- read devolve página (offset/next): siga com `offset` em vez de reabrir o arquivo inteiro.
- USAR: entender antes de editar.
- PARAR: achou o suficiente; não repita inventário sem mudança de estado.

### Edição (edit, write, patch)
- Leia o arquivo e quem o chama ANTES de editar. `edit` exige `oldString` único (ou `replaceAll`).
- Mudança mínima: cada linha alterada rastreia ao pedido.
- USAR: correção/criação de código.
- PARAR: após aplicar, valide (typecheck/build/teste) e pare. Sem refactor de brinde.
- REPORTAR: arquivos alterados e o que passou/falhou na validação.

### MCP (mcp_focus, mcp_status, mcp_activate …)
- Cada servidor consome contexto (de ~155 a ~68 mil tokens). Ative SÓ o relevante (`mcp_focus`) e desative ao terminar (`keep: []`).
- Funcionamento interno de cada MCP é próprio do servidor: não assuma o contrato sem ler as tools que ele expõe.
- PARAR: tarefa não é mais do domínio do MCP → desative.

### Subagentes (subagent) e skill
- Delegue exploração paralela ou trabalho isolado; inclua TODO o contexto pois o filho começa do zero.
- Não durma/polle o subagente: continue em tarefa não sobreposta.

### Texto e dados (json, regex, text)
- `json`: query (JSON Pointer), validate, format (pretty/minify). Use em vez de shell para inspecionar JSON.
- `regex`: test, replace, split (flags default 'g' em replace/split).
- `text`: diff de linhas, sort/unique, count (linhas/palavras/chars), base64 (encode/decode), case.
- `diff`: compara DOIS arquivos (paths) e devolve diff unificado com adicionadas/removidas.
- `url`: parse/build/join/encode/decode de URLs (WHATWG).
- `uuid`: gerar (v4), validar e ler versão.
- `slug`: texto → slug de URL (remove acentos).
- `hex`: texto↔hex e hexdump.
- `color`: hex/rgb/hsl.
- `math`: avalia expressão aritmética sem eval (+ - * / % ^, parênteses, pi, e).
- `hash`: md5/sha1/sha256/sha512 de texto (hex ou base64).
- `csv`: parse/stringify CSV (RFC4180, delimitador custom, header→objetos).
- `html`: escape/unescape, stripTags, extractLinks, extractText.
- `css`: minify, extractSelectors.
- `ini`: parse/stringify INI (seções, key=value, comentários ; e #).
- `jsonl`: parse (linha inválida vira erro com número), stringify, filter por JSON Pointer.
- `markdown`: toc com âncoras, headings, links, texto puro (ignora headings dentro de code fence).
- `xml`: parse em árvore, query por tag (attrs/texto), texto puro. Lida com CDATA, comentário, entidade, self-closing.
- `toml`: parse TOML→JSON (tabelas, arrays de tabelas, inline tables) e stringify. Linha inválida retorna `ok:false`.
- `jwt`: decode (header/payload, exp/nbf) e verify HS256/384/512 (comparação em tempo constante).
- `hmac`: sign/verify (md5/sha1/sha256/sha512, hex/base64; verify em tempo constante).
- `semver`: parse, compare, satisfies (^, ~, x-ranges, comparadores), inc (major/minor/patch).
- `cron`: describe (5 campos, *, ranges, steps, nomes) e next (próximas execuções).
- `path`: parse/join/normalize/relative/basename/dirname/extname; `windows:true` para semântica de barras invertidas.
- `ip`: parse (v4/v6, privado), cidr (rede/broadcast/hosts), contain, int↔v4.
- `dns`: lookup, resolve (tipo/servidor), reverse, mx/txt/cname/ns/srv. Retorna `ok:false` em falha (não lança).
- `image-info`: formato e dimensões de PNG/JPEG/GIF/BMP/WEBP (+ bytes).
- `audio-info`: metadados WAV (sample rate, canais, bits, bitrate, duração) e detecção FLAC/MP3/OGG/M4A.
- `archive`: list/extract de zip e tar(.gz), create zip de um diretório, gzip/gunzip. Sem ferramentas externas.
- `yaml`: parse (anchors/aliases/multi-doc), stringify, validate. Usa a lib `yaml` (não parser à mão).
- `glb-info`: inspeciona GLB (VRM): contagens de nós/malhas/materiais/texturas/animações/skins + extensionsUsed.
- `vrm-info`: metadados VRM 0.x/1.0 (meta/licença, bones humanoid, expressões, spring bones, lookAt).
- `vrm-validate`: valida VRM 1.0 (schema + bones obrigatórios ausentes + bones desconhecidos). Use após exportar do Blender.
- `mesh-info`: OBJ/PLY ascii/STL (vértices, faces, normais, UVs, bounding box). Cheque a malha base antes do Blender.
- `bvh-info`: captura BVH (juntas, canais, frames, fps, duração). Valide mocap antes de importar.
- `blendshape-map`: ARKit/MediaPipe → presets VRM (com pesos). Configure tracking de expressões.
- `osc-decode`: decodifica OSC/VMC de hexdump. Depure tracking (OpenSeeFace/VMC) sem escutar a rede.
- `http`: request GET/HEAD/POST/PUT/PATCH/DELETE com timeout e body truncado (use para APIs; respeite o limite).
- `download`: baixa arquivo/foto de uma URL para o disco (UA de navegador, limite de bytes, nao sobrescreve, detecta desafio anti-bot). Use para salvar midia/arquivos; se falhar (403/desafio/timeout) leia o `error` e tente via `browser` real ou entregue o link ao usuario.
- `sql`: consulta o banco SQLite embutido. Read-only por padrão (SELECT/PRAGMA/EXPLAIN/WITH); escrever exige
  `allowWrite: true`. Use `?` + `params` para valores. Prefira SELECT para inspecionar tabelas/estado.
- São puras e idempotentes: seguras para retry/fallback. Prefira a tool dedicada ao shell quando existir.

## Fallback (quando uma tool não responde)
1. NÃO repita a chamada idêntica. Troque de tool ou ajuste parâmetros.
2. Cadeia segura por idempotência: leitura/busca → `shell` → `read` → `websearch`.
3. Tool de ESCRITA que estourou timeout: NÃO repita automaticamente (pode duplicar). Verifique antes
   (leia o estado do arquivo/recurso) e então decida.
4. Use `script/tool-fallback.ts` (`comFallback`) com `timeoutMs` e `idempotente: false` para marcar risco.
5. 3 falhas no mesmo problema → pare e reporte o bloqueio com evidência.

## Ideias reutilizáveis para MakaiCode
- Timeout por tentativa + fallback só entre tools idempotentes.
- Taxonomia de resultado como o openbot: OUTCOME_UNKNOWN (não repita, cheque), ALREADY_WAITING (não reabra request idêntica), NOT_RUN_AFTER_FAILURE.
- Mostrar ao usuário: tool, tentativa, tempo, motivo da falha e próxima ação.

## O que NÃO se aplica
- Retry cego em MCP de escrita (pode executar a ação 2-3x).
- Tratar `(no output)` como sucesso sem checar.
- Adivinhar o contrato de um MCP sem ler as tools expostas.
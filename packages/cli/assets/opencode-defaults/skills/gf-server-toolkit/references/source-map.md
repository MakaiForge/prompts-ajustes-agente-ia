# Mapa da fonte e do runtime

## 1. Quatro lugares

| Lugar | Para que serve | Tamanho |
|---|---|---|
| `~/.local/share/makaicode/grandfantasia` (ou `makaicode-tools` ao lado do binário; caminho em `~/.config/makaicode/gf-tools.json`) | **runtime instalado pelo app** (extraído do bundle no primeiro uso) | ~5,3 GB |
| `Server_Dokers/documentos` | só fallback opcional (`GF_SOURCE`/`GF_TOOLS`/`GF_DOCS`); o build não usa | ~8,6 GB |
| `.makaicode/grandfantasia` (fork) | **fonte do build** — 4,9 GB na pasta, 45 MB versionados | ~4,9 GB |
| `.makaicode/skills/gf-server-toolkit` | treino, manifesto, índice, dispatcher, MCP | ~1 MB |
| `~/.config/makaicode/skills/gf-server-toolkit` | skill instalada pelo binário | ~1 MB |

O binário embute a skill e o **bundle completo** do toolkit (tools/ + docs/).
No primeiro uso, o app extrai o bundle para
`~/.local/share/makaicode/grandfantasia` em segundo plano. A skill não depende
do checkout do fork; o build lê `.makaicode/grandfantasia` e o caminho externo é só fallback.

## 2. Layout instalado

```
~/.local/share/makaicode/grandfantasia/
├── FULL-MANIFEST.json        # SHA-256/tamanho de todos os arquivos
├── docs/                     # documentação completa
└── tools/
    ├── alquimia/
    ├── analise/
    ├── deploy/
    ├── ini-colunas/
    ├── itens-site/
    ├── lojas-npcs/
    ├── makai/
    ├── patch-binario/
    ├── terreno/
    ├── traducao/
    ├── validador-makai/
    ├── _ghidra/              # instalação + ghidra-scripts
    ├── python3.14/           # CPython standalone
    ├── patch-venv/           # venv relocável (links relativos)
    ├── _vendor/
    └── tools/docs/
```

O caminho real do runtime fica em `~/.config/makaicode/gf-tools.json`
(gravado pelo app); o estado da extração fica em
`<base>/.local/share/makaicode/.makaicode-gf-bundle.json`; o log em
`~/.config/makaicode/logs/gf-setup.log`.

## 3. O que vai no bundle completo

- `tools/` + `docs/` no manifesto: **12.724 arquivos + 1.061 links** (13.785
  entradas), 5.238.323.152 bytes; a extração grava também o `FULL-MANIFEST.json`.
- Ghidra 12.1.2, CPython 3.14 standalone, `patch-venv` relocável, `traducao`,
  `tools/docs`, assets e dados grandes.
- Ficam fora: `_build`, `_backups`, `_work`, `.wine-test`, projetos Ghidra,
  `.venv` e `node_modules` aninhados.
- `FULL-MANIFEST.json` com SHA-256 de cada arquivo e o alvo de cada link.
- O bundle é gerado de `.makaicode/grandfantasia` (dentro do fork) por
  `script/gf-bundle.ts`; o binário ganha um trailer `MKGFB001` antes do
  trailer `MKREAB01` do REA. Nenhuma pasta externa participa do build.

## 4. O que está versionado na cópia do fork (45 MB)

- `tools/`: 287 arquivos + 7 scripts Ghidra; extensões `.py`, `.sh`, `.c`,
  `.h`, `.java`, `.asm`, `.def`, `.md`, `.json`, `.ini`, `.csv`, `.txt`,
  `.yaml`, `.yml`, com limite de 4 MB.
- `docs/`: 1.510 arquivos; `.md` e scripts `.py/.sh/.java/.c/.h/.asm`
  (limite 4 MB), mais `.txt` pequeno.
- `MANIFEST.json`: 884 ferramentas; 53 principais; 276 executáveis; 5 GUI.
- Serve para consulta/diff e para regenerar o manifesto; **não** é o runtime.

## 5. Manifesto e índice

- `references/tools.json`: manifesto runtime (884 entradas). Campos: `id`,
  `source`, `root`, `path`, `category`, `kind`, `interpreter`, `runnable`,
  `gui`, `risk`, `description`, `args`, `docs`, `copied`, `size`, `main`.
- `references/tool-index.md`: tabela principal + 884 linhas agrupadas.
- `FULL-MANIFEST.json` (instalado): manifesto completo com SHA-256.
- `references/docs.md`: índice dos documentos principais.
- `references/workflows.md`: fluxos por categoria.
- `references/safety.md`: encoding, backup, rede, versões.
- `references/mcp.md`: MCP do produto (5 tools).
- `scripts/gf-tools.py`: dispatcher.
- `scripts/gf_mcp.py`: MCP stdio de leitura, registrado pelo bootstrap.

## 6. Atualizar a cópia de consulta

```bash
cd /caminho/do/fork/Makai_code
python3 script/import-gf-tools.py --check
python3 script/import-gf-tools.py
```

O importador é idempotente: apaga e recopia `tools`/`docs` da cópia, regenera
`tools.json` e `tool-index.md`; **não** sobrescreve `SKILL.md`, `workflows.md`,
`safety.md`, `source-map.md`, `mcp.md` nem os scripts.

Para outra origem:

```bash
python3 script/import-gf-tools.py --source /outro/Server_Dokers/documentos
```

## 7. Build e instalação

O `script/build-app.sh`:

1. compila o binário (`script/build.ts`);
2. gera o manifesto completo e o bundle GF (`script/gf-bundle.ts`);
3. anexa o GF ao binário (trailer `MKGFB001`);
4. anexa o REA/OpenBot por último (trailer `MKREAB01`);
5. arquiva em `dist/releases/` e copia para a Área de Trabalho.

No primeiro uso, `ensureGrandFantasiaTools` detecta que o toolkit não está
pronto, lê o trailer GF e roda o próprio binário com
`MAKAICODE_GF_BUNDLE_EXTRACT=1` em segundo plano. A extração usa streaming e
não bloqueia a abertura do app. `MAKAICODE_GF_SETUP=0` desliga a instalação.

Valide:

```bash
python3 ~/.config/makaicode/skills/gf-server-toolkit/scripts/gf-tools.py env
python3 ~/.config/makaicode/skills/gf-server-toolkit/scripts/gf-tools.py list --main --limit 5
python3 ~/.config/makaicode/skills/gf-server-toolkit/scripts/gf-tools.py verify
python3 ~/.config/makaicode/skills/gf-server-toolkit/scripts/gf-tools.py verify --full
```

## 8. Relação com o toolkit 761

- `gf-761-toolkit` cobre o **EXE**: `gf761_tool.py`, sites, remount, caves,
  hooks, build, verify, decompile, rename.
- `gf-server-toolkit` cobre **dados/servidor/tradução** e referencia o 761.
- Ambos usam `GF_TOOLS`; o 761 usa `patch-venv`, `_ghidra` e `_build`.
- Para patch do EXE, comece pelo 761; para DB/lojas/tradução/mapas, use esta.

## 9. MCP

O MCP `gf-tools` é registrado automaticamente, preservando desativação explícita.
Ele usa o mesmo manifesto e o dispatcher, mas limita execução a risco `read`.
Veja `references/mcp.md` para configuração V2, launcher portátil e limites.

## 10. Propriedade e licença

A fonte é o projeto GrandFantasia/Server_Dokers do usuário. O importador
preserva os arquivos e o `LICENSE.md`/READMEs que existirem; a skill é MIT
para o código de integração. Não redistribua dados do jogo sem direito.

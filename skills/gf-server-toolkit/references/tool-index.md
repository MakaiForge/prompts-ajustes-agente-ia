# Indice de ferramentas GrandFantasia

Gerado por `script/import-gf-tools.py`. Nao edite a mao.

- Fonte: `$GF_TOOLS/..` (runtime instalado; ver `~/.config/makaicode/gf-tools.json`)
- Ferramentas mapeadas: **884**
- Principais: **53**
- Executaveis diretos: **276**
- GUI: **5**
- Gerado em: `2026-10-30T05:27:04+00:00`

## Como chamar

```bash
python3 ~/.config/makaicode/skills/gf-server-toolkit/scripts/gf-tools.py list
python3 ~/.config/makaicode/skills/gf-server-toolkit/scripts/gf-tools.py show <id>
python3 ~/.config/makaicode/skills/gf-server-toolkit/scripts/gf-tools.py run <id> [args...]
python3 ~/.config/makaicode/skills/gf-server-toolkit/scripts/gf-tools.py doc --list
```

Riscos: `read` (consulta), `write` (altera dados), `build` (compila), `network` (remoto).
O dispatcher exige `--allow-write` para `write`, `build` e `network`.

## Ferramentas principais

| ID | O que faz | Args | Risco | Docs |
|---|---|---|---|---|
| `docs/05-traducao/aplica_manifesto.py` | Aplica o manifesto no lookup_pt.ini. | `--manifesto`, `--cliente`, `--curados`, `--conferir-curados`, `--corrigir`, `--confiar-em` | write | `docs/05-traducao/167-lookup-runtime-ptbr-metodo.md`, `docs/05-traducao/169-registro-traducao-ptbr.md`, `docs/05-traducao/177-manifesto-completo-gap-pt-com-id.md` |
| `docs/05-traducao/audita_servidor.py` | Audita a traducao no servidor (DB/Translate). | `--cliente`, `--lang`, `--srv-db`, `--srv-tr`, `--top`, `--saida` | read | `docs/05-traducao/167-lookup-runtime-ptbr-metodo.md`, `docs/05-traducao/169-registro-traducao-ptbr.md`, `docs/05-traducao/177-manifesto-completo-gap-pt-com-id.md` |
| `docs/05-traducao/gera_manifesto_completo.py` | Gera o manifesto completo PT-BR (gap/IDs). | `--srv-db`, `--srv-tr`, `--cliente`, `--lookup`, `--curados`, `--pg-tabelas` | write | `docs/05-traducao/167-lookup-runtime-ptbr-metodo.md`, `docs/05-traducao/169-registro-traducao-ptbr.md`, `docs/05-traducao/177-manifesto-completo-gap-pt-com-id.md` |
| `docs/05-traducao/lookup-runtime/aplica_lookup.py` | Aplica o lookup PT-BR. | `--cliente`, `--lang`, `--tsv`, `--tabela`, `--dry-run`, `--backup` | write | `docs/05-traducao/167-lookup-runtime-ptbr-metodo.md`, `docs/05-traducao/169-registro-traducao-ptbr.md`, `docs/05-traducao/177-manifesto-completo-gap-pt-com-id.md` |
| `docs/05-traducao/lookup-runtime/audita_traducao.py` | Audita a traducao PT-BR. | `--cliente`, `--lang`, `--arquivo`, `--fila`, `--fila-out`, `--relatorio` | read | `docs/05-traducao/167-lookup-runtime-ptbr-metodo.md`, `docs/05-traducao/169-registro-traducao-ptbr.md`, `docs/05-traducao/177-manifesto-completo-gap-pt-com-id.md` |
| `docs/05-traducao/lookup-runtime/colhe_srv.py` | Colhe strings do servidor. | `--cliente`, `--lang`, `--faltantes`, `--saida`, `--resto` | read | `docs/05-traducao/167-lookup-runtime-ptbr-metodo.md`, `docs/05-traducao/169-registro-traducao-ptbr.md`, `docs/05-traducao/177-manifesto-completo-gap-pt-com-id.md` |
| `docs/05-traducao/lookup-runtime/consulta_pt.py` | Consulta a traducao PT-BR. | `termos`, `--lookup`, `--limite`, `--so-exato` | read | `docs/05-traducao/167-lookup-runtime-ptbr-metodo.md`, `docs/05-traducao/169-registro-traducao-ptbr.md`, `docs/05-traducao/177-manifesto-completo-gap-pt-com-id.md` |
| `docs/05-traducao/lookup-runtime/fila_pt.py` | Fila de traducao PT-BR. | `--cliente`, `--lang`, `--alvo`, `--lote`, `--so_chines`, `--saida` | write | `docs/05-traducao/167-lookup-runtime-ptbr-metodo.md`, `docs/05-traducao/169-registro-traducao-ptbr.md`, `docs/05-traducao/177-manifesto-completo-gap-pt-com-id.md` |
| `docs/editor de text iso xxx/editor_ini_gf.py` | GUI editor .ini GF (tema escuro). | — | write | `docs/01-fundamentos/00-regra-encoding-iso-8859-1.md`, `docs/01-fundamentos/99-edicao-encoding-iso8859.md` |
| `docs/editor de text iso xxx/tradutor iso 8859/tradutor_iso8859.py` | Tradutor standalone ISO-8859. | `input`, `-o`, `-s`, `-t`, `-e`, `--gui` | write | `docs/01-fundamentos/00-regra-encoding-iso-8859-1.md`, `docs/01-fundamentos/99-edicao-encoding-iso8859.md` |
| `docs/servidor-761-traducao/ferramentas-pt/converte_db.py` | Converte C_*.ini do cliente para CP1252+ASCII sem quebrar o jogo. | `--fonte`, `--original`, `--saida` | write | `docs/05-traducao/167-lookup-runtime-ptbr-metodo.md`, `docs/05-traducao/178-como-continuar-traducao-pt.md`, `docs/03-servidor/85-TicketServer-Python.md` |
| `docs/servidor-761-traducao/ferramentas-pt/corrige_acentos_hkscs.py` | Corrige acentos PT gravados como Big5-HKSCS. | `--fonte` | write | `docs/05-traducao/167-lookup-runtime-ptbr-metodo.md`, `docs/05-traducao/178-como-continuar-traducao-pt.md`, `docs/03-servidor/85-TicketServer-Python.md` |
| `docs/servidor-761-traducao/ferramentas-pt/corrige_dialogue.py` | Corrige o C_Dialogue.ini. | — | write | `docs/05-traducao/167-lookup-runtime-ptbr-metodo.md`, `docs/05-traducao/178-como-continuar-traducao-pt.md`, `docs/03-servidor/85-TicketServer-Python.md` |
| `docs/servidor-761-traducao/ferramentas-pt/patch_exe.py` | Cria o GrandFantasia PT.exe com suporte a traducao PT-BR. | — | write | `docs/05-traducao/167-lookup-runtime-ptbr-metodo.md`, `docs/05-traducao/178-como-continuar-traducao-pt.md`, `docs/03-servidor/85-TicketServer-Python.md` |
| `docs/servidor-761-traducao/ferramentas-pt/sincroniza_anuncios_violet.py` | Aplica templates de anuncio do cliente Violet. | — | write | `docs/05-traducao/167-lookup-runtime-ptbr-metodo.md`, `docs/05-traducao/178-como-continuar-traducao-pt.md`, `docs/03-servidor/85-TicketServer-Python.md` |
| `docs/servidor-761-traducao/ferramentas-pt/sincroniza_spells_violet.py` | Aplica nomes oficiais de habilidades do Violet. | `--fonte`, `--violet`, `--dry-run` | write | `docs/05-traducao/167-lookup-runtime-ptbr-metodo.md`, `docs/05-traducao/178-como-continuar-traducao-pt.md`, `docs/03-servidor/85-TicketServer-Python.md` |
| `docs/servidor-761-traducao/ferramentas-pt/sincroniza_violet.py` | Aplica a terminologia oficial do cliente Violet. | `--fonte`, `--violet`, `--dry-run` | write | `docs/05-traducao/167-lookup-runtime-ptbr-metodo.md`, `docs/05-traducao/178-como-continuar-traducao-pt.md`, `docs/03-servidor/85-TicketServer-Python.md` |
| `tools/alquimia/alq_gerar_db.py` | Gera o DB de alquimia. | — | write | `docs/06-patches-ferramentas/69-mapeamento-tres-alquimias-fase1-20260822.md`, `docs/06-patches-ferramentas/73-ativacao-alquimia-super-20260928.md`, `docs/06-patches-ferramentas/74-alquimia-magica-34280-patches-20260928.md` |
| `tools/alquimia/alq_recarregar_pre_fabrica.py` | Recarrega a pre-fabrica de alquimia. | — | write | `docs/06-patches-ferramentas/69-mapeamento-tres-alquimias-fase1-20260822.md`, `docs/06-patches-ferramentas/73-ativacao-alquimia-super-20260928.md`, `docs/06-patches-ferramentas/74-alquimia-magica-34280-patches-20260928.md` |
| `tools/alquimia/alq_restaurar_fabrica.py` | Restaura a fabrica de alquimia. | — | write | `docs/06-patches-ferramentas/69-mapeamento-tres-alquimias-fase1-20260822.md`, `docs/06-patches-ferramentas/73-ativacao-alquimia-super-20260928.md`, `docs/06-patches-ferramentas/74-alquimia-magica-34280-patches-20260928.md` |
| `tools/analise/compare.py` | Compara DBs/arquivos e gera diff. | — | read | `docs/04-cliente/106-extrair-pkg-cliente.md`, `docs/06-patches-ferramentas/140-itens-duracao-uso-permanente.md` |
| `tools/analise/importar_cliente.py` | Importa assets do cliente para o DB/site. | — | write | `docs/04-cliente/106-extrair-pkg-cliente.md`, `docs/06-patches-ferramentas/140-itens-duracao-uso-permanente.md` |
| `tools/analise/map_kb.py` | Mapeia a knowledge base (KB) de mapas. | `--src`, `--dst`, `--out`, `--cfg`, `--names`, `--side` | read | `docs/04-cliente/106-extrair-pkg-cliente.md`, `docs/06-patches-ferramentas/140-itens-duracao-uso-permanente.md` |
| `tools/analise/varredura_761.py` | Varredura de dados/estruturas do 761. | — | read | `docs/04-cliente/106-extrair-pkg-cliente.md`, `docs/06-patches-ferramentas/140-itens-duracao-uso-permanente.md` |
| `tools/deploy/instalar-761.sh` | instalar-761.sh — instala a cadeia de render completa do Grand Fantasia 7.6.1 numa pasta de jogo. Roda sempre que algo estourar (o launcher Electron APLICA O PERFIL DE RENDER POR CIMA e apaga d3d9.dll/gf_fog.* — ver REA… | `--so-verificar` | network | `docs/03-servidor/85-TicketServer-Python.md`, `docs/03-servidor/86-LoginServer-Python.md`, `docs/03-servidor/87-WorldServer-Python.md` |
| `tools/deploy/noite-761.sh` | deploy/noite-761.sh — monta a cadeia do proxy D3D9 na pasta do jogo (build 761) e ajusta o gf_fog.ini com os valores pedidos (noite ~30%, tint azulada). Reverte com: ./desfazer-noite-761.sh | — | network | `docs/03-servidor/85-TicketServer-Python.md`, `docs/03-servidor/86-LoginServer-Python.md`, `docs/03-servidor/87-WorldServer-Python.md` |
| `tools/ini-colunas/bake.py` | Backup e mount de .ini do servidor para edicao. | — | write | `docs/01-fundamentos/99-edicao-encoding-iso8859.md`, `docs/01-fundamentos/00-regra-encoding-iso-8859-1.md` |
| `tools/ini-colunas/colunas_ini.py` | Inspeciona/edita colunas de .ini ISO-8859-1. | `path`, `--lang`, `--fix`, `--no-backup`, `--quiet` | write | `docs/01-fundamentos/99-edicao-encoding-iso8859.md`, `docs/01-fundamentos/00-regra-encoding-iso-8859-1.md` |
| `tools/ini-colunas/verify_gamedata.py` | Valida gamedata/DB contra regras. | `--gamedir`, `--txt`, `--ext`, `--output`, `--verbose` | read | `docs/01-fundamentos/99-edicao-encoding-iso8859.md`, `docs/01-fundamentos/00-regra-encoding-iso-8859-1.md` |
| `tools/itens-site/gen_calibracao_mapas.py` | Gera calibracao de mapas. | — | write | `docs/06-patches-ferramentas/112-site-mobs-nivel-e-vendedores-personalizados.md`, `docs/06-patches-ferramentas/155-arquivo-colecao-collection-20260925.md`, `docs/06-patches-ferramentas/156-give-item-registra-colecao-20260925.md` |
| `tools/itens-site/gerar_diario.py` | Gera o diario/HTML do site de itens. | `--aplicar` | write | `docs/06-patches-ferramentas/112-site-mobs-nivel-e-vendedores-personalizados.md`, `docs/06-patches-ferramentas/155-arquivo-colecao-collection-20260925.md`, `docs/06-patches-ferramentas/156-give-item-registra-colecao-20260925.md` |
| `tools/itens-site/mapejar_icons_site.py` | Mapeia icones de itens para o site. | `fase`, `dir`, `--nomes`, `--base-json`, `--dest`, `--bruto` | write | `docs/06-patches-ferramentas/112-site-mobs-nivel-e-vendedores-personalizados.md`, `docs/06-patches-ferramentas/155-arquivo-colecao-collection-20260925.md`, `docs/06-patches-ferramentas/156-give-item-registra-colecao-20260925.md` |
| `tools/itens-site/regerar_png_itemicon.py` | Regera PNGs de itemicon. | `--apply`, `--ids`, `--owner`, `--log` | write | `docs/06-patches-ferramentas/112-site-mobs-nivel-e-vendedores-personalizados.md`, `docs/06-patches-ferramentas/155-arquivo-colecao-collection-20260925.md`, `docs/06-patches-ferramentas/156-give-item-registra-colecao-20260925.md` |
| `tools/lojas-npcs/add_fantasia.py` | Adiciona/edita fantasia de loja/NPC no DB e publica; CLI com backup. | `--cliente`, `--servidor`, `--item`, `--suit`, `--de`, `--para` | write | `docs/06-patches-ferramentas/110-adicionar-fantasias-guia-completo.md`, `docs/06-patches-ferramentas/112-site-mobs-nivel-e-vendedores-personalizados.md`, `docs/06-patches-ferramentas/128-guia-editar-lojas-npcs-spawns.md` |
| `tools/lojas-npcs/gen_vendedores_custom.py` | Gera vendedores/NPCs customizados a partir de receita JSON. | — | write | `docs/06-patches-ferramentas/110-adicionar-fantasias-guia-completo.md`, `docs/06-patches-ferramentas/112-site-mobs-nivel-e-vendedores-personalizados.md`, `docs/06-patches-ferramentas/128-guia-editar-lojas-npcs-spawns.md` |
| `tools/lojas-npcs/rd_publicar.py` | Publica arquivos no servidor remoto (rede). | — | network | `docs/06-patches-ferramentas/110-adicionar-fantasias-guia-completo.md`, `docs/06-patches-ferramentas/112-site-mobs-nivel-e-vendedores-personalizados.md`, `docs/06-patches-ferramentas/128-guia-editar-lojas-npcs-spawns.md` |
| `tools/makai/build.sh` | Compila a DLL Makai. | `--enable-stdcall-fixup` | build | `docs/06-patches-ferramentas/101-ferramentas-criadas.md`, `docs/03-servidor/85-TicketServer-Python.md`, `docs/03-servidor/89-MissionServer-Python.md` |
| `tools/patch-binario/gf761_tool.py` | Ferramenta principal do EXE 761: sites, remount/unremount, caves/hooks, build, verify, decompile e rename. | `cmd`, `name`, `--exe`, `--version`, `--in`, `--out` | write | `tools/README.md`, `tools/QUICKSTART.md`, `tools/MANUAL.md` |
| `tools/patch-binario/gf_dbload_hooks.py` | Hooks de carregamento de DB (dbload) no cliente/servidor. | — | write | `tools/README.md`, `tools/QUICKSTART.md`, `tools/MANUAL.md` |
| `tools/patch-binario/gf_hooks.py` | Gerencia hooks/code caves e artefatos do EXE. | — | write | `tools/README.md`, `tools/QUICKSTART.md`, `tools/MANUAL.md` |
| `tools/patch-binario/gf_patch_engine.py` | Motor de patch do EXE: le recipe, aplica bytes e valida o resultado. | — | write | `tools/README.md`, `tools/QUICKSTART.md`, `tools/MANUAL.md` |
| `tools/patch-binario/gf_rename.py` | Renomeia funcoes/enderecos no Ghidra e exporta o mapa de nomes. | `cmd`, `--full`, `--no-save`, `--no-strings`, `--outdir`, `--exe` | write | `tools/README.md`, `tools/QUICKSTART.md`, `tools/MANUAL.md` |
| `tools/patch-binario/gf_rename_sites.py` | Renomeia patch sites e mantem o mapa de VAs. | — | write | `tools/README.md`, `tools/QUICKSTART.md`, `tools/MANUAL.md` |
| `tools/run-ci.sh` | Roda a CI local do toolkit (check/fase3/smoke). | `--update-md5s`, `--json`, `--only`, `--skip-compare`, `--version`, `--in` | build | `tools/README.md`, `docs/01-fundamentos/01-regras-de-trabalho.md` |
| `tools/terreno/camera_console.py` | Console de camera para mapas. | `--porta` | read | `docs/06-patches-ferramentas/165-editor-saphael-terrenos-20260928.md`, `docs/02-referencia/12-mapas-ambientes.md` |
| `tools/terreno/editor_api.py` | API/editor de terreno. | `--porta` | write | `docs/06-patches-ferramentas/165-editor-saphael-terrenos-20260928.md`, `docs/02-referencia/12-mapas-ambientes.md` |
| `tools/terreno/gf_fsm.py` | Editor/CLI de FSM de mapas. | `fsm`, `x`, `y`, `saida`, `--cena`, `--lado` | write | `docs/06-patches-ferramentas/165-editor-saphael-terrenos-20260928.md`, `docs/02-referencia/12-mapas-ambientes.md` |
| `tools/terreno/gf_nif.py` | Inspeciona/converte NIF (modelos) do cliente. | `nif`, `fsm`, `fsm_velho`, `fsm_novo`, `saida`, `--offsets` | write | `docs/06-patches-ferramentas/165-editor-saphael-terrenos-20260928.md`, `docs/02-referencia/12-mapas-ambientes.md` |
| `tools/terreno/gf_sweep.py` | Varre e relata funcoes, hooks e estruturas. | `fsm`, `--top`, `--saida` | read | `docs/06-patches-ferramentas/165-editor-saphael-terrenos-20260928.md`, `docs/02-referencia/12-mapas-ambientes.md` |
| `tools/traducao/light_tool.py` | Editor de luz/iluminacao de mapas 750/761. | `path`, `out_json`, `in_json`, `out_ini`, `out_bin`, `--id` | write | `docs/05-traducao/167-lookup-runtime-ptbr-metodo.md`, `docs/05-traducao/169-registro-traducao-ptbr.md`, `docs/05-traducao/177-manifesto-completo-gap-pt-com-id.md` |
| `tools/traducao/montar_db_pt_761.py` | Monta o DB PT-BR do 761. | — | write | `docs/05-traducao/167-lookup-runtime-ptbr-metodo.md`, `docs/05-traducao/169-registro-traducao-ptbr.md`, `docs/05-traducao/177-manifesto-completo-gap-pt-com-id.md` |
| `tools/traducao/preencher_src_itens.py` | Preenche o campo src de itens no DB. | `--apply`, `--owner`, `--log` | write | `docs/05-traducao/167-lookup-runtime-ptbr-metodo.md`, `docs/05-traducao/169-registro-traducao-ptbr.md`, `docs/05-traducao/177-manifesto-completo-gap-pt-com-id.md` |
| `tools/validador-makai/run.sh` | Valida hooks do EXE via Ghidra headless. | — | read | `docs/06-patches-ferramentas/101-ferramentas-criadas.md`, `docs/04-cliente/98-extracao-remontagem-binario-exe-20260908.md` |

## Todas as ferramentas

### `docs/04-cliente` (5)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `docs/04-cliente/97-gf761-decompile/DecompileAll.java` | Decompila todas as funções de um binário PE32 Uso: DECOMP_DIR=/tmp/... analyzeHeadless ... -process GrandFantasia.exe -scriptPath /tmp/opencode/gf761 -postScript DecompileAll.java | — | unknown |
| `docs/04-cliente/97-gf761-decompile/DecompileTargets.java` | Decompila funcões que referenciam strings-alvo (codepage/loader/traducao). Uso: DECOMP_DIR=/tmp/... analyzeHeadless ... -process GrandFantasia.exe -scriptPath /tmp/opencode/gf761 -postScript DecompileTargets.java | — | unknown |
| `docs/04-cliente/97-gf761-decompile/DecompileTargets2.java` | Decompila funcões que referenciam strings-alvo (codepage/loader/traducao). Uso: DECOMP_DIR=/tmp/... analyzeHeadless ... -process GrandFantasia.exe -scriptPath /tmp/opencode/gf761 -postScript DecompileTargets.java | — | unknown |
| `docs/04-cliente/97-gf761-decompile/gf-pickup-handler.c` | ===== CALLER OF DISPLAY CREATOR: FUN_0071e470 @ 0071e470 | — | unknown |
| `docs/04-cliente/97-gf761-decompile/gf-targets.c` | ===== setSBUpLow @ 004e4096 :: void __cdecl setSBUpLow(threadmbcinfostruct * param_1) | — | unknown |

### `docs/05-traducao` (37)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `docs/05-traducao/aplica_manifesto.py` | Aplica o manifesto no lookup_pt.ini. | `--manifesto`, `--cliente`, `--curados`, `--conferir-curados`, `--corrigir` | write |
| `docs/05-traducao/audita_servidor.py` | Audita a traducao no servidor (DB/Translate). | `--cliente`, `--lang`, `--srv-db`, `--srv-tr`, `--top` | read |
| `docs/05-traducao/gera_manifesto.py` | gera_manifesto.py — UM arquivo JSON com todas as chaves que a DLL não cobre. | `--log`, `--cliente`, `--srv-db`, `--srv-tr`, `--saida` | write |
| `docs/05-traducao/gera_manifesto_completo.py` | Gera o manifesto completo PT-BR (gap/IDs). | `--srv-db`, `--srv-tr`, `--cliente`, `--lookup`, `--curados` | write |
| `docs/05-traducao/glossario_servidor.py` | glossario_servidor.py — nome próprio que o servidor ainda mostra em chinês. | — | write |
| `docs/05-traducao/lookup-runtime/acentos_pt.py` | acentos_pt.py — acento PORTUGUÊS, curado, e só o que é inequívoco. | — | write |
| `docs/05-traducao/lookup-runtime/acentua_fonte.py` | acentua_fonte.py — acenta os TEMPLATES e o GLOSS de traduz_fragmentos.py. | `--alvo`, `--aplicar`, `--relatorio` | write |
| `docs/05-traducao/lookup-runtime/acentuar.py` | acentuar.py -- corrige o PT sem acento do caminho automatico. | `--cliente`, `--lang`, `--dir`, `--aplicar`, `--so` | write |
| `docs/05-traducao/lookup-runtime/aplica_lookup.py` | Aplica o lookup PT-BR. | `--cliente`, `--lang`, `--tsv`, `--tabela`, `--dry-run` | write |
| `docs/05-traducao/lookup-runtime/audita_db_pt.py` | audita_db_pt.py -- cobertura PT do DB INTEIRO, arquivo por arquivo | `--cliente`, `--lang`, `--alvo`, `--so-falta`, `--saida` | read |
| `docs/05-traducao/lookup-runtime/audita_real.py` | audita_real.py -- cobertura PT-BR com a SEMANTICA REAL da makai.dll | `--cliente`, `--db`, `--lang`, `--saida`, `--saida-campos` | read |
| `docs/05-traducao/lookup-runtime/audita_traducao.py` | Audita a traducao PT-BR. | `--cliente`, `--lang`, `--arquivo`, `--fila`, `--fila-out` | read |
| `docs/05-traducao/lookup-runtime/campo.py` | campo.py -- monta o TSV de traducao de CAMPO INTEIRO a partir de um .txt. | `n`, `hex`, `txt`, `saida`, `--juntar` | write |
| `docs/05-traducao/lookup-runtime/campo_grupo.py` | campo_grupo.py -- traduz UM campo e aplica a todos os quase-iguais. | `--cliente`, `--lang`, `--alvo`, `--lote`, `--saida` | write |
| `docs/05-traducao/lookup-runtime/colhe_srv.py` | Colhe strings do servidor. | `--cliente`, `--lang`, `--faltantes`, `--saida`, `--resto` | read |
| `docs/05-traducao/lookup-runtime/consulta_pt.py` | Consulta a traducao PT-BR. | `termos`, `--lookup`, `--limite`, `--so-exato` | read |
| `docs/05-traducao/lookup-runtime/contexto.py` | contexto.py -- mostra o campo inteiro de um registro, linha a linha, com o PT que JÁ está em uso nas linhas irmãs. | `alvo`, `--cliente`, `--lang`, `--tsv`, `--so-gaps` | read |
| `docs/05-traducao/lookup-runtime/corta_cauda.py` | corta_cauda.py -- tira o '/<chinês>' colado no fim do valor | `--cliente`, `--lang`, `--dry-run` | write |
| `docs/05-traducao/lookup-runtime/dedup_lookup.py` | dedup_lookup.py -- remove entrada ANTERIOR de chave que reaparece depois | `--cliente`, `--lang`, `--dry-run` | write |
| `docs/05-traducao/lookup-runtime/fecha_54.py` | fecha_54.py -- escreve as 54 traducoes que faltavam, com o hex exato | `--gaps`, `--saida`, `--acertos` | write |
| `docs/05-traducao/lookup-runtime/fila_continuar.py` | fila_continuar.py -- o numero do trabalho que falta, e como retomar. | `--cliente`, `--lang`, `--alvo`, `--historico` | read |
| `docs/05-traducao/lookup-runtime/fila_pt.py` | Fila de traducao PT-BR. | `--cliente`, `--lang`, `--alvo`, `--lote`, `--so_chines` | write |
| `docs/05-traducao/lookup-runtime/focar_arquivo.py` | focar_arquivo.py -- unidade de trabalho: UM arquivo C_ ate 100%. | `--cliente`, `--lang`, `--alvo`, `--lote`, `--saida` | read |
| `docs/05-traducao/lookup-runtime/gate_lookup.py` | gate_lookup.py -- o arquivo vai pro ar? le, e nao acredita em ninguem | `--cliente`, `--lang` | read |
| `docs/05-traducao/lookup-runtime/mapeia_campos.py` | mapeia_campos.py -- junta as linhas faltantes por CAMPO (registro) | `--cliente`, `--lang`, `--alvo`, `--saida`, `--saida-campo` | read |
| `docs/05-traducao/lookup-runtime/mkcampo.py` | Gera o TSV de traducao de CAMPO INTEIRO a partir de um arquivo .txt. | — | write |
| `docs/05-traducao/lookup-runtime/mostra_sujo.py` | mostra_sujo.py -- imprime as linhas cujo valor tem '/<chinês>' colado no fim | `--cliente`, `--lang`, `--tabela`, `--limite`, `--resumo` | read |
| `docs/05-traducao/lookup-runtime/proximo_lote.py` | proximo_lote.py — imprime o proximo lote de linhas a traduzir, por frequencia, ja com o hex e a tabela de origem. Uso: python3 proximo_lote.py [N] [offset] | — | read |
| `docs/05-traducao/lookup-runtime/repara_lookup.py` | repara_lookup.py — Corrige data/Translate/lookup_<lang>.ini. | `--cliente`, `--lang`, `--srv-db`, `--srv-tr`, `--override` | read |
| `docs/05-traducao/lookup-runtime/tabela_origem.py` | tabela_origem.py -- "essa linha de chines vem de qual INI?" | `--cliente`, `--srv-db`, `--saida`, `--procura` | read |
| `docs/05-traducao/lookup-runtime/termos_pendentes.py` | termos_pendentes.py -- quais termos do glossario ainda faltam, por frequencia. | `--cliente`, `--srv-db`, `--srv-tr`, `--termos`, `--alvo` | read |
| `docs/05-traducao/lookup-runtime/traduz.py` | Grava um lote de traducao no TSV de override do PT. Valida o hex contra o conjunto de linhas que REALMENTE precisam de traducao (a_traduzir.json), nao contra o lookup — sao linhas novas por definicao. | — | read |
| `docs/05-traducao/lookup-runtime/traduz_auto.py` | traduz_auto.py -- fecha as chaves faltantes do lookup_pt.ini por REGRA | `--faltantes`, `--saida`, `--resto`, `--estatisticas` | read |
| `docs/05-traducao/lookup-runtime/traduz_fragmentos.py` | traduz_fragmentos.py — Traduz as LINHAS isoladas que o par (tabela,id) nao alcancou, por PADRAO + DICIONARIO de termos. | `--cliente`, `--srv-db`, `--srv-tr`, `--saida`, `--relatorio` | read |
| `docs/05-traducao/lookup-runtime/verifica_tudo.py` | verifica_tudo.py -- auditoria INDEPENDENTE do lookup_pt.ini inteiro | `--cliente`, `--lang`, `--srv-db`, `--max-exemplos`, `--ignorar-campos-grandes` | read |
| `docs/05-traducao/traducao-servidor-cliente/gera_dict_pt.py` | gera_dict_pt.py — gera data/dict_pt.txt (chave chinês UTF-8 -> valor PT UTF-8) ============================================================================== Para a DLL Mecanismo B (texto cru servidor->cliente). | — | write |
| `docs/05-traducao/traducao-servidor-cliente/gera_t_overlay.py` | gera_t_overlay.py — Gera os T_*.ini (overlay client-side) a partir do db_BR do servidor. | `--db-br`, `--output`, `--dry-run`, `--table` | write |

### `docs/07-relatorios-historico` (58)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `docs/07-relatorios-historico/Estudo-Moedas-Universais-ZoneServer/anexos/ZoneServer101.targets.c` | ===== Deserialize @ 00a73610 ===== | — | unknown |
| `docs/07-relatorios-historico/Estudo-Moedas-Universais-ZoneServer/anexos/buyitems.asm` | buyitems.asm | — | unknown |
| `docs/07-relatorios-historico/Estudo-Moedas-Universais-ZoneServer/anexos/citemquery.asm` | citemquery.asm | — | unknown |
| `docs/07-relatorios-historico/Estudo-Moedas-Universais-ZoneServer/anexos/patch_moeda_8901.py` | patch_moeda_8901.py — aplica/reverte o patch do caso 3 (price_type 3) do BuyItems. | — | write |
| `docs/07-relatorios-historico/monitor/monitor-cenas/add_fantasias.py` | add_fantasias.py — Fase 2: adiciona fantasias/cosmeticos no servidor + cliente + site. | `--ids`, `--file`, `--names`, `--apply`, `--strict` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/add_npc_loja.py` | add_npc_loja.py — CRIA/EDITA UM NPC DE LOJA (S_Npc.ini.bin) E OPCIONALMENTE SPAWNA NA CENA. | `--id`, `--base`, `--bin`, `--out`, `--shop` | write |
| `docs/07-relatorios-historico/monitor/monitor-cenas/add_portal.py` | add_portal.py — CRIA UM PORTAL DE TELETRANSPORTE numa cena S### (gateway_area + event_area). | `--cena`, `--dest`, `--x`, `--y`, `--w` | write |
| `docs/07-relatorios-historico/monitor/monitor-cenas/add_shop_v2.py` | CRIADOR DE LOJA DE NPC — pipeline completo: decripta S_Store.ini.bin original, adiciona/modifica uma loja (formato real V.2/182) e RE-CRIPTA o .bin. | `--shop`, `--items`, `--bin`, `--out`, `--itemini` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/ajusta_queda.py` | ajusta_queda.py — AJUSTA O PONTO DE QUEDA (aparição NORMAL + REVIVE) de QUALQUER cena, perto de um NPC (ex.: vendedor de teste em cena vazia). | `--cena`, `--x`, `--y`, `--z`, `--npc` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/ajusta_queda_s777.py` | ajusta_queda_s777.py — AJUSTA O PONTO DE QUEDA DA S777 (Rede de Dimensão Baby). | `--cliente`, `--dry-run`, `--no-restart` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/ajusta_queda_s814.py` | ajusta_queda_s814.py — WRAPPER da S814 para o ajusta_queda.py (generalizado). | `--cliente`, `--x`, `--y`, `--z`, `--container` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/analisar_duplicatas_npc.py` | analisar_duplicatas_npc.py — distingue duplicatas INTENCIONAIS de erros de edição nos pares "mesmo NPC" (< 5px) do scan de colisões. | `--min`, `--cena-dir`, `--json`, `--salvar` | read |
| `docs/07-relatorios-historico/monitor/monitor-cenas/analisar_snapshots.py` | analisar_snapshots.py — SÉRIE TEMPORAL da saúde dos vendedores de teste. | `--dir`, `--json`, `--html`, `--no-nomes` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/anexar_auditoria_historico.py` | anexar_auditoria_historico.py — anexa a ÚLTIMA auditoria de cada vendedor ao registro dele no vendedores_historico.json, fechando o histórico completo. | `--json`, `--hist`, `--dry-run`, `--web`, `--no-run` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/auditar_historico.py` | auditar_historico.py — RELATÓRIO DE AUDITORIA CONSOLIDADO (2026-08-08). | `--json`, `--id`, `--hist`, `--cliente`, `--corrige` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/auditar_orfao.py` | auditar_orfao.py — AUDITORIA DOS SHOPIDs ÓRFÃOS DO S_Store. | `--json`, `--limite`, `--com-itens`, `--vazias` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/backfill_historico.py` | backfill_historico.py — BACKFILL do docs/vendedores_historico.json com os 6 vendedores de teste ORIGINAIS (62515/62545/62546/62604/62605/62547), para a auditoria começar completa. | — | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/bootcheck.py` | bootcheck.py — replica exata da validacao de boot do ZoneServer. | — | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/calibracao_minimapa.py` | calibracao_minimapa.py — CALIBRAÇÃO AUTOMÁTICA do minimapa de uma cena. | `--cena`, `--json`, `--html` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/checar_historico.py` | checar_historico.py — cruza o docs/vendedores_historico.json (auditoria) com os spawns REAIS das cenas do servidor (Data/scene/S###.ini.bin) e reporta cada vendedor registrado como: ✅ OK — tem spawn na cena registrada 🔀… | `--json`, `--id`, `--hist`, `--avisa-movido` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/compara_relatorios.py` | compara_relatorios.py — DIFF de duas rodadas do relatório de prontidão. | `--arquivo`, `--r1`, `--r2`, `--arquivo1`, `--arquivo2` | read |
| `docs/07-relatorios-historico/monitor/monitor-cenas/diff_spawns_npc.py` | diff_spawns_npc.py — DIFF de SPAWNS [npc] entre o servidor ATUAL e a fonte canônica ORIGINAL 006.074.64.64, POR CENA, listando SÓ o que divergiu. | `--local`, `--container`, `--origem`, `--cena`, `--json` | read |
| `docs/07-relatorios-historico/monitor/monitor-cenas/edit_fala.py` | edit_fala.py — EDITA FALAS DE NPC NO JOGO (T_Dialogue.ini do CLIENTE). | — | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/fix_checksums_cliente.py` | fix_checksums_cliente.py — REPARA a GameDataFileListT.txt do cliente. | `--cliente`, `--dry-run` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/gen_arquivos_json.py` | gen_arquivos_json.py — gera web/assets/arquivos.json (aba Arquivos do painel). | `--out` | write |
| `docs/07-relatorios-historico/monitor/monitor-cenas/gen_cenas_db.py` | gen_cenas_db.py — GERA assets/cenas_db.json (catálogo de cenários do painel). | — | write |
| `docs/07-relatorios-historico/monitor/monitor-cenas/gen_doc_audio.py` | gen_doc_audio.py — GERA o doc "13-audio-musicas.md" (na pasta docs/) com TODO o áudio do cliente extraído UltimateFULL: - sound/ : 2.407 efeitos .wav por família + Motion.ini (animação → som) - bgm/ : 176 músicas (bgm##… | `--out` | write |
| `docs/07-relatorios-historico/monitor/monitor-cenas/gen_doc_cenas_vazias.py` | gen_doc_cenas_vazias.py — GERA o doc "23-cenas-vazias.md" (na pasta docs/) catalogando as CENAS VAZIAS (0 NPC) do servidor como candidatas a cenários novos: campos de batalha, arenas, lojas exclusivas, salas de evento. | `--out`, `--no-sync` | write |
| `docs/07-relatorios-historico/monitor/monitor-cenas/gen_doc_itens.py` | gen_doc_itens.py — gera docs/16-itens-consumiveis.md | — | write |
| `docs/07-relatorios-historico/monitor/monitor-cenas/gen_doc_mapas.py` | gen_doc_mapas.py — GERA o doc "12-mapas-ambientes.md" (na pasta docs/) com TODAS as texturas de mapa do cliente extraído UltimateFULL + modelos de cenário, céu, navegação (.smp) e o cruzamento cena ↔ nome PT (T_Node.ini… | `--out` | write |
| `docs/07-relatorios-historico/monitor/monitor-cenas/gen_doc_mestre.py` | gen_doc_mestre.py — GERA o doc "15-mapa-mestre-cliente.md" (na pasta docs/): o ÍNDICE MESTRE do cliente UltimateFULL. - Árvore completa de pastas com contagens (caminha o cliente inteiro) - As PONTES entre os dados (ite… | `--out` | write |
| `docs/07-relatorios-historico/monitor/monitor-cenas/gen_doc_npcs_lojas_dialogos.py` | stub regenerado — módulo que o gen_itemdb_json.py importa (recuperação). | — | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/gen_doc_orfaos.py` | gen_doc_orfaos.py — GERA docs/29-orfaos-sstore.md: catálogo dos ShopIDs ÓRFÃOS do S_Store (existem no S_Store mas nenhum NPC aponta — Service 3580). | `--out`, `--json` | write |
| `docs/07-relatorios-historico/monitor/monitor-cenas/gen_doc_personagens.py` | gen_doc_personagens.py — GERA o doc "10-personagens-texturas-fantasias.md" (na pasta docs/) com TODAS as texturas de personagem do cliente extraído UltimateFULL + catálogo de itens por categoria (acessórios, fantasias,… | `--out`, `--max-per-cat` | write |
| `docs/07-relatorios-historico/monitor/monitor-cenas/gen_doc_ui.py` | gen_doc_ui.py — GERA o doc "14-ui-icones-telas.md" (na pasta docs/) com TODA a interface do cliente extraído UltimateFULL: - ui/itemicon/ : ícones de itens (8.918 .dds) — o ícone = modelo minúsculo - ui/skillicon/ : íco… | `--out`, `--max-families` | write |
| `docs/07-relatorios-historico/monitor/monitor-cenas/gen_itemdb_json.py` | DOC 19 — CATÁLOGO COMPLETO DA LOJA DE ITENS (S_ItemMall). | — | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/gen_lojistas_db.py` | gen_lojistas_db.py — GERA web/assets/lojistasdb.json (NPCs de LOJA do servidor). | — | write |
| `docs/07-relatorios-historico/monitor/monitor-cenas/gen_mapa_kaslow.py` | gen_mapa_kaslow.py — GERA HTML navegável do mapa de uma CENA com os vendedores marcados sobre o minimapa real do cliente (ui/map/s###m.dds). Original: Kaslow (S003); generalizado para qualquer cena com minimapa (ex.: S8… | `--cena`, `--titulo`, `--sub`, `--foco`, `--ref` | write |
| `docs/07-relatorios-historico/monitor/monitor-cenas/gen_vendedores_web.py` | gen_vendedores_web.py — GERA assets/vendedores.json (vendedores de teste por cena). | — | write |
| `docs/07-relatorios-historico/monitor/monitor-cenas/gf_decrypt.py` | DOC 17 — MAPA COMPLETO DE NPCS REVENDEDORES, LOJAS E CAIXAS DE DIÁLOGO. | — | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/listar_modelos.py` | stub regenerado — listar_modelos (T_Npc do cliente). | — | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/mapear_cenas.py` | stub regenerado — mapear_cenas (lê as cenas .ini decriptadas do servidor). | — | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/pkg_extract.py` | Extração do cliente GF 7.58 (GrandFantasia) por VARREDURA FÍSICA dos .pkg. | — | read |
| `docs/07-relatorios-historico/monitor/monitor-cenas/pkg_extract_AT.py` | Extração do cliente GF 7.58 (GrandFantasia) por VARREDURA FÍSICA dos .pkg. | — | read |
| `docs/07-relatorios-historico/monitor/monitor-cenas/update_gamedatalist.py` | update_gamedatalist.py — registra no GameDataFileList.txt os arquivos novos do cliente. | `--gamedir`, `--apply`, `--dry-run` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/ver_historico.py` | ver_historico.py — LEITURA VISUAL do docs/vendedores_historico.json. | `--cena`, `--id`, `--json`, `--arquivo`, `--checar` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/verifica_port.py` | verifica_port.py — Fase 1: verifica se itens de OUTRA base entram na nossa sem quebrar. | `--ids`, `--file`, `--allow-i0`, `--json-out` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/votar_orientacao.py` | Determina a orientação correta (x,y)→(row,col) POR CENA. | — | unknown |
| `docs/07-relatorios-historico/monitor/monitor-cenas/votar_smp_lojistas.py` | Vota a orientação (x,y)→(row,col) universal usando SÓ LOJISTAS vs SMP. | — | unknown |
| `docs/07-relatorios-historico/monitor/monitor-vendedores/analisar_snapshots.py` | analisar_snapshots.py — SÉRIE TEMPORAL da saúde dos vendedores de teste. | `--dir`, `--json`, `--html`, `--no-nomes` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-vendedores/anexar_auditoria_historico.py` | anexar_auditoria_historico.py — anexa a ÚLTIMA auditoria de cada vendedor ao registro dele no vendedores_historico.json, fechando o histórico completo. | `--json`, `--hist`, `--dry-run`, `--web`, `--no-run` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-vendedores/auditar_historico.py` | auditar_historico.py — RELATÓRIO DE AUDITORIA CONSOLIDADO (2026-08-08). | `--json`, `--id`, `--hist`, `--cliente`, `--corrige` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-vendedores/backfill_historico.py` | backfill_historico.py — BACKFILL do docs/vendedores_historico.json com os 6 vendedores de teste ORIGINAIS (62515/62545/62546/62604/62605/62547), para a auditoria começar completa. | — | unknown |
| `docs/07-relatorios-historico/monitor/monitor-vendedores/checar_historico.py` | checar_historico.py — cruza o docs/vendedores_historico.json (auditoria) com os spawns REAIS das cenas do servidor (Data/scene/S###.ini.bin) e reporta cada vendedor registrado como: ✅ OK — tem spawn na cena registrada 🔀… | `--json`, `--id`, `--hist`, `--avisa-movido` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-vendedores/compara_relatorios.py` | compara_relatorios.py — DIFF de duas rodadas do relatório de prontidão. | `--arquivo`, `--r1`, `--r2`, `--arquivo1`, `--arquivo2` | read |
| `docs/07-relatorios-historico/monitor/monitor-vendedores/gf_decrypt.py` | DOC 17 — MAPA COMPLETO DE NPCS REVENDEDORES, LOJAS E CAIXAS DE DIÁLOGO. | — | unknown |
| `docs/07-relatorios-historico/monitor/monitor-vendedores/ver_historico.py` | ver_historico.py — LEITURA VISUAL do docs/vendedores_historico.json. | `--cena`, `--id`, `--json`, `--arquivo`, `--checar` | unknown |
| `docs/07-relatorios-historico/monitor/monitor-vendedores/ver_posicao.sh` | ver_posicao.sh — lê as ÚLTIMAS posições registradas do jogador nos logs GMCommand. Como usar (teste de renascimento em Kaslow): 1. Logar com cas, morrer em Kaslow, renascer. 2. SEM ANDAR, digitar QUALQUER comando GM no… | `--todas`, `--ultimas` | unknown |

### `docs/cliente` (95)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `docs/cliente/dll-traducao-gf761/Ferramentas/generate_report.py` | generate_report.py — Gera relatório do que falta traduzir | — | write |
| `docs/cliente/dll-traducao-gf761/Ferramentas/verify_translations.py` | verify_translations.py — Verifica compatibilidade entre T_*.ini e C_*.ini | — | unknown |
| `docs/cliente/dll-traducao-gf761/build_makai.sh` | build_makai.sh — Compila makai.dll (hook CString::assign + catálogo modular) | `--enable-stdcall-fixup` | write |
| `docs/cliente/dll-traducao-gf761/engearia gf/ferramentas/cataloga_tudo.py` | cataloga_tudo.py — Classificação COMPLETA das 52.683 funções do GrandFantasia-761.c | `--c`, `--saida` | unknown |
| `docs/cliente/dll-traducao-gf761/engearia gf/ferramentas/extract_opcodes.py` | Extract Opcodes & Network Classes from GrandFantasia Decompilation ================================================================== Lê os arquivos .c descompilados e extrai: 1. Classes CNC_CZ_* (comandos C→S e S→C) 2.… | — | unknown |
| `docs/cliente/dll-traducao-gf761/engearia gf/ferramentas/gera_catalogos_subsistemas.py` | gera_catalogos_subsistemas.py — Catálogo MD automático por subsistema | `--csv`, `--saida`, `--top` | unknown |
| `docs/cliente/dll-traducao-gf761/engearia gf/ferramentas/mapear_c.py` | mapear_c.py — Mapeador estatico do GrandFantasia-761.c (dump Ghidra) | `--c`, `--saida` | read |
| `docs/cliente/dll-traducao-gf761/src/dinput8.def` | dinput8.def | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_debug.c` | dinput8_debug.c — DLL proxy de debug: hooka DrawTextA + MultiByteToWideChar Mostra TODAS as chamadas de texto para entender o fluxo. Sem tradução ainda — apenas log. / | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_diag.c` | dinput8_diag.c — DLL de diagnóstico Hooka TODAS as funções de texto possíveis para descobrir qual o jogo realmente usa para renderizar. / | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_diag2.c` | dinput8_diag2.c — DLL de diagnóstico FINAL Loga TODAS as chamadas CreateFileA/W, sem filtro. Descobre: quem abre arquivos, com que caminho, por qual API. / | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_f1_idioma.c` | dinput8_f1_idioma.c — DLL de Tradução GF761 (Grand Fantasia Makai) FASE 1: identificar o idioma pelo translate_config.ini =================================================================== OBJETIVO DA FASE 1 (APENAS):… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_filehook.c` | dinput8_filehook.c — DLL de tradução local (CreateFileA hook) Hook CreateFileA: quando jogo abre C_*.ini, redireciona para versão traduzida. Caminhos resolvidos via GetModuleFileNameW (wide) — funciona para qualquer use… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_final.c` | dinput8_final.c — DLL de Tradução Client-Side v1.0 Fluxo: 1. Lê translate_config.ini → qual idioma usar 2. Carrega T_*.ini da pasta data/Translate_{IDIOMA}/ 3. Hooka DrawTextA (USER32) via IAT 4. Quando jogo vai exibir… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_loader.c` | dinput8_loader.c — DLL proxy v4: recv/WSARecv hook para tradução TCP Hooka recv() e WSARecv() para interceptar texto que vem do servidor e substituir por tradução PT usando T_*.ini locais. / | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_loader_final.c` | dinput8_loader_final.c — DLL que ativa o loader nativo de tradução O que faz: 1. NOPa o check que desliga o loader (RVA 0x788e24) 2. Loga o que o jogo lê de T_*.ini 3. NÃO modifica arquivos, NÃO hooka funções O loader n… | — | read |
| `docs/cliente/dll-traducao-gf761/src/dinput8_log.c` | dinput8_log.c — DLL proxy simples (log-only, sem hooks) O jogo carrega os C_*.ini traduzidos diretamente de data/db/. Esta DLL apenas proxy o DirectInput8Create e gera log. / | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_logtrain.c` | dinput8_logtrain.c — DLL de DIAGNÓSTICO (log amplo exe<->DLL) — v0.2 UNICODE =================================================================== OBJETIVO: capturar o máximo de informação real do diálogo entre o GrandFan… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_mecB.c` | dinput8_mecB.c — DLL de Tradução GF761 (Mecanismo B — texto cru em memória) =================================================================== Abordagem: hooks IAT ROBUSTOS (percorre a import table por nome de DLL + fu… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_overlay.c` | dinput8_overlay.c — DLL de Tradução GF761 (Makai) — Fase 2 =================================================================== Mecanismo: 1. Lê translate_config.ini para idioma (BR/ES/EU/FR) 2. Patchea exe em memória: N… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_proxy.c` | dinput8_proxy.c — DLL Proxy de Traducao GF761 (versao final) ============================================================= Intercepta texto chinês (Big5/CP950) no rendering e traduz para PT. Fluxo: 1. Carrega dict_pt.tx… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_redirect.c` | dinput8_redirect.c — DLL que redireciona leitura de C_*.ini Quando o jogo pede: data\db\C_Monster.ini A DLL responde com: data\db_BR\C_Monster.ini Assim o EXE continua lendo de data/db/, mas na verdade recebe os arquivo… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_trace.c` | dinput8_trace.c — DLL de TRACE (Mecanismo B3) para GF761 ======================================================= Objetivo: CONFIRMAR qual handler processa o texto cru que chega do servidor no exe aa321094 (cliente 0.761… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_trace_f1f970.c` | dinput8_trace_f1f970.c — DLL TRADUTORA (Mecanismo B3) p/ GF761 ============================================================= Alvo: VA 0x71f9a0 (RVA 0x31f9a0) — FUN_0071f9a0, GARGALO UNIVERSAL de texto/chat do cliente aa… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_final.c` | dinput8_traducao_final.c — DLL de Tradução GF761 (Mecanismo A + B) ================================================================== Mecanismo A: Hook CreateFileA → redireciona data\db\ para data\db_{lang}\ Mecanismo B… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_final.def` | dinput8_traducao_final.def | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_test1.c` | dinput8_traducao_test1.c — DLL TRADUTORA (Mecanismo B3) p/ GF761 — TESTE 1 ========================================================================== Entradas REAIS (prova por disassembly em 2026-09-06): - FUNIL UNIVERS… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_test2.c` | dinput8_traducao_test2.c — DLL TRADUTORA (Mecanismo B3) p/ GF761 — TESTE 2 ========================================================================== Entradas REAIS (prova por disassembly em 2026-09-06): - FUNIL UNIVERS… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v10.c` | dinput8_traducao_v10.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v11.c` | dinput8_traducao_v11.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v12.c` | dinput8_traducao_v12.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v13.c` | dinput8_traducao_v13.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v14.c` | dinput8_traducao_v14.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v15.c` | dinput8_traducao_v15.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v16.c` | dinput8_traducao_v16.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v17.c` | dinput8_traducao_v17.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v18.c` | dinput8_traducao_v18.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v19.c` | dinput8_traducao_v19.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v2.c` | dinput8_traducao_v2.c — DLL de Tradução GF761 (MELHORADA) ============================================================ Mecanismo A: Hook CreateFileA → redireciona data\db\ para data\db_{lang}\ Mecanismo B: Hook DrawText… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v2.def` | dinput8_traducao_v2.def | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v20.c` | dinput8_traducao_v20.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v21.c` | dinput8_traducao_v21.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v22.c` | dinput8_traducao_v22.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v23.c` | dinput8_traducao_v23.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v24.c` | dinput8_traducao_v24.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v25.c` | dinput8_traducao_v25.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v26.c` | dinput8_traducao_v26.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v27.c` | dinput8_traducao_v27.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v28.c` | dinput8_traducao_v28.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v29.c` | dinput8_traducao_v29.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v3.c` | dinput8_traducao_v3.c — DLL de Tradução GF761 (COMPLETA) ============================================================ Mecanismo A: Hook CreateFileA → redireciona data\db\ para data\db_{lang}\ Mecanismo B: Hook DrawTextA… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v3.def` | dinput8_traducao_v3.def | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v30.c` | dinput8_traducao_v30.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v4.c` | dinput8_traducao_v4.c — DLL de Tradução GF761 (OTIMIZADA) ============================================================ Mecanismo A: Hook CreateFileA → redireciona data\db\ para data\db_{lang}\ Mecanismo B: Hook DrawText… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v5.c` | dinput8_traducao_v6.c — DLL de Tradução GF761 (EVOLUÇÃO v6) ============================================================ TUDO de v1-v5 + NOVAS MELHORIAS (total: 40+ melhorias): 31. Inline hook (detour): jmp rel32 como b… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v6.c` | dinput8_traducao_v7.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v6 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v7.c` | dinput8_traducao_v7.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v8.c` | dinput8_traducao_v8.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_traducao_v9.c` | dinput8_traducao_v9.c — DLL de Tradução GF761 (EVOLUÇÃO v7) ============================================================ TUDO de v1-v7 + NOVAS MELHORIAS: 43. Inline hook (detour): jmp rel32 no início da função original… | — | write |
| `docs/cliente/dll-traducao-gf761/src/dinput8_translate_v7.c` | dinput8_translate_v7.c — DINPUT8 Proxy + Traducao runtime (Grand Fantasia 761) ============================================================================= Baseado no makai/dinput8_translate.c com correcoes: 1. is_targ… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_v8.c` | dinput8_v8.c — DLL de tradução v8 (com assembly separado) Diferença das versões anteriores: - Hooks em arquivo .S separado (não inline assembly) - Correção do bug do ebx em makai_hooks.S - Usa variável global para salva… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/dinput8_v9.c` | dinput8_v9.c — DLL de tradução v9 (corrigida) CORREÇÃO DO CRASH: v8 empurrava endereço de retorno falso → [ebp+8] lia lixo → crash v9 empurra text_id REAL no lugar correto → funciona Build: i686-w64-mingw32-gcc -Wall -O… | — | build |
| `docs/cliente/dll-traducao-gf761/src/dll_log_only.c` | dll_log_only.c — DLL mínima para teste de log ================================================ Objetivo: verificar se a DLL é carregada pelo jogo. NÃO faz nada além de log. Sem hooks, sem tradução. Compile: i686-w64-min… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/harness_overlay.c` | harness_overlay.c — Harness de teste para dinput8_overlay.dll SIMULA o GrandFantasia.exe: - Nome: GrandFantasia.exe (para a DLL logar e fazer o patch) - Carrega dinput8.dll (proxy → hook IAT de CreateFileA) - Abre data\… | — | write |
| `docs/cliente/dll-traducao-gf761/src/hashmap.c` | hashmap.c — Hash map FNV-1a (port do Violet.dll) Baseado em: FUN_10008990 (FNV-1a hash) FUN_100085c0 (hash map lookup) FUN_100110a0 (hash map insert) FUN_10059880 (hash map insert wrapper) FUN_10061760 (hash rehash) / i… | — | read |
| `docs/cliente/dll-traducao-gf761/src/hashmap.h` | hashmap.h — Hash map FNV-1a (port do Violet.dll) ifndef HASHMAP_H define HASHMAP_H | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/hook_install.c` | hook_install.c — Instalador de hooks JMP patch (port do Violet.dll) Baseado em FUN_100d9660 (JMP patcher): VirtualProtect(addr, 5, PAGE_EXECUTE_READWRITE, &old) *addr = 0xE9 *(addr+1) = target - addr - 5 VirtualProtect(… | — | write |
| `docs/cliente/dll-traducao-gf761/src/hook_install.h` | hook_install.h — Instalador de hooks JMP patch (port do Violet.dll) ifndef HOOK_INSTALL_H define HOOK_INSTALL_H | — | write |
| `docs/cliente/dll-traducao-gf761/src/ini_parser.c` | ini_parser.c — Parser de INI pipe-delimited (port do Violet.dll) Baseado em FUN_10062950 (parser de conteúdo INI) Formato: chave/valor// (uma entrada por linha) Separador: '/' para chave/valor, '\n' para fim de linha CO… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/ini_parser.h` | ini_parser.h — Parser de INI pipe-delimited (port do Violet.dll) ifndef INI_PARSER_H define INI_PARSER_H | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/log.c` | log.c — Sistema de log da makai.dll include "makai.h" include "log.h" | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/log.h` | log.h — Sistema de log da makai.dll ifndef LOG_H define LOG_H | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/maikai_final/dinput8.def` | dinput8.def | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/maikai_final/makai_translate.c` | makai_translate.c — dinput8.dll única = proxy dinput8 + motor de tradução ========================================================================= Build (MinGW 32-bit): i686-w64-mingw32-gcc -Wall -O2 -shared -s -static… | — | build |
| `docs/cliente/dll-traducao-gf761/src/makai.def` | makai.def | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/makai.h` | makai.h — Header principal da Makai.dll (port do Violet) ifndef MAKAI_H define MAKAI_H | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/makai_dll.c` | makai_dll.c — DllMain principal da Makai.dll (port do Violet.dll) Arquitetura (como o Violet): 1. DLL_PROCESS_ATTACH → instala hooks + carrega traduções 2. Hooks redirecionam funções do EXE para handlers da DLL 3. Tradu… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/test_5nop_hook.c` | test_5nop_hook.c — Teste: escrever 5 bytes NOP no hook site Se crashar = o JMP de 5 bytes causa problema (overwrote algo importante) Se NÃO crashar = problema é com o JMP apontando para handler / | — | write |
| `docs/cliente/dll-traducao-gf761/src/test_nop_hook.c` | test_nop_hook.c — Teste mínimo: escrever 1 byte NOP no hook site Se crashar = anti-tamper do jogo Se NÃO crashar = problema é com o JMP/JCC do hook / | — | write |
| `docs/cliente/dll-traducao-gf761/src/text_hooks.c` | text_hooks.c — Hook CString::assign (RVA 0x97B0 no EXE 6,1,80,80; 0x9650 no 750/GF) com log ponte ARQUITETURA (aprendida com Violet.dll): O jogo GrandFantasia usa CString::assign (0x4097B0 neste build) como funnel point… | — | build |
| `docs/cliente/dll-traducao-gf761/src/text_hooks.h` | text_hooks.h — Hooks de interceptação de texto (port do Violet.dll) ifndef TEXT_HOOKS_H define TEXT_HOOKS_H | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/translate_dll.c` | translate_dll.c — DLL de Tradução para Grand Fantasia 761 (v2) ============================================================== Baseado em: - makai.c + makai_hooks.c (motor de tradução via getters) - Doc 95: "getTextIndex… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/translate_dll_v1_ERRADA.c` | translate_dll.c — DLL de Tradução para Grand Fantasia 761 ========================================================= Tradução do jogo via proxy DINPUT8 + hook em MultiByteToWideChar. MECANISMO: 1. Atua como proxy da DINP… | — | write |
| `docs/cliente/dll-traducao-gf761/src/translate_dll_v3.c` | translate_dll_v3.c — DLL de Tradução para Grand Fantasia 761 (v3) ================================================================= Sem assembly inline (__attribute__((naked))). Usa patch direto nos RVAs + trampolines e… | — | write |
| `docs/cliente/dll-traducao-gf761/src/translate_dll_v4.c` | translate_dll_v4.c — DINPUT8 proxy + translation hooks ===================================================== Based on makai.c + makai_hooks.c Compilada com: i686-w64-mingw32-gcc -Wall -O2 -shared -s -static-libgcc O que… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/translate_dll_v5.c` | translate_dll_v5.c — DINPUT8 proxy + load T_*.ini (SEM hooks) ============================================================ Versão sem assembly inline para testar se a DLL carrega. Se funcionar, adicionamos hooks depois.… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/translation_loader.c` | translation_loader.c — Carregador de traduções modularizadas Catálogo: data\Translate\<lang>\ (subpastas por categoria) Fallback: data\Translate\pt\ quando <lang> não existe. Cada arquivo .ini é formato pipe-delimited (… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/translation_loader.h` | translation_loader.h — Carregador de arquivos T_*.ini (port do Violet.dll) ifndef TRANSLATION_LOADER_H define TRANSLATION_LOADER_H | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/ui_hooks.c` | ui_hooks.c — Hooks de tradução para UI NOTA: DrawTextA/SetWindowTextA hooks REMOVIDOS - causavam tela preta. A tradução de UI é feita pelo hook CString::assign (text_hooks.c) que já está funcionando corretamente. Este a… | — | write |
| `docs/cliente/dll-traducao-gf761/src/ui_hooks.h` | ui_hooks.h — Hooks de tradução para UI ifndef UI_HOOKS_H define UI_HOOKS_H | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/violet_hooks.c` | violet_hooks.c — Hooks baseados na análise do Violet.dll ESTRATÉGIA: O jogo já tem um sistema de tradução nativo que: 1. Carrega T_*.ini em hashmap (FUN_1005b530) 2. Usa lookup por Big5 char (FUN_100084a0) ou int ID (FU… | — | read |
| `docs/cliente/dll-traducao-gf761/src/violet_hooks.h` | violet_hooks.h — Hooks de display (DrawTextA, SetWindowTextA) ifndef VIOLET_HOOKS_H define VIOLET_HOOKS_H | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/violet_patches.c` | violet_patches.c — Patches diretos de memória (port do Violet.dll) Baseado em FUN_100d7db0, FUN_100d7d10, FUN_100d7d60 Replica os patches do Violet para: - Scene Event UI strings (FUN_100dfbc0) - Título da janela (FUN_1… | — | unknown |
| `docs/cliente/dll-traducao-gf761/src/violet_patches.h` | violet_patches.h — Patches diretos de memória (port do Violet.dll) ifndef VIOLET_PATCHES_H define VIOLET_PATCHES_H | — | unknown |
| `docs/cliente/dll-traducao-gf761/tools/translate_c_ini.py` | Traduz C_*.ini (chinês) → PT-BR usando T_*.ini de Translate_BR. v3: Lê por \r\n (não \n) para preservar \n embutidos no texto chinês. | — | unknown |

### `docs/dll` (42)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `docs/dll/build.sh` | build.sh — Compilar Makai.dll (version.dll proxy) | `--enable-stdcall-fixup` | build |
| `docs/dll/estudos/abbreviate_translations.py` | abbreviate_translations.py — Abrevia traduções longas para caber na UI. | — | unknown |
| `docs/dll/estudos/apply_overrides.py` | apply_overrides.py — Aplica ajustes_ui.json {chinês: PT} no lookup.ini. Remove duplicadas da mesma chave, grava valor único limpo. Uso após build_lookup.py + import_nomes.py. | — | write |
| `docs/dll/estudos/audit_item.py` | audit_item.py — Auditoria DIRETA nos .ini (sem JSON no meio). | — | unknown |
| `docs/dll/estudos/build_lookup.py` | build_lookup.py — Gera arquivo simples chinês_big5/PT para a DLL | — | write |
| `docs/dll/estudos/gen_continuations.py` | gen_continuations.py — Pareia linhas de CONTINUACAO TW↔BR por (arquivo,id,indice). | — | unknown |
| `docs/dll/estudos/gen_functions.py` | gen_functions.py — Gera functions/*.json a partir de: db_mapping_full.json (chinês+hex por (arquivo,id,col)) + translate_mapping_full.json (PT por (arquivo,id)) + Translate/lookup.ini (PT das chaves já resolvidas). | — | write |
| `docs/dll/estudos/gen_functions_rest.py` | gen_functions_rest.py — Gera functions/*.json para os C_*.ini sem função. Mesmo esquema: db, id, col, hex, cn, pt. PT do T_ (1º campo) ou lookup. Uso: python3 gen_functions_rest.py | — | write |
| `docs/dll/estudos/gen_server.py` | gen_server.py — Gera server_cn.json e server_pt.json do Translate do servidor. Cada entrada: arquivo, id, hex (checksum), texto. %s1/%n%/%c%/%d: %s1..%s9 = lacunas de texto preenchidas na ordem (item, nome, valor) %n% =… | — | write |
| `docs/dll/estudos/generate_dll_data.py` | generate_dll_data.py — Gera o bloco de tradução embutido na DLL. | — | write |
| `docs/dll/estudos/import_nomes.py` | import_nomes.py — Anexa pares chinês->PT (nomes do servidor, sem id) ao lookup.ini. Idempotente. - Chave nova: anexa. - Chave existente com valor poluído (alta fração >=0x80, ex. mojibake vindo de T_ antigos) + valor no… | — | read |
| `docs/dll/estudos/join_lookup.py` | join_lookup.py — Monta Translate/lookup.ini a partir de: base (db_mapping + translate_mapping, 1º campo) + functions/*.json + nomes_auto.json, com ajustes_ui.json por cima. Trava de checksum: hex tem que ser == big5(cn)… | — | read |
| `docs/dll/estudos/json_to_ini.py` | json_to_ini.py — Converte JSON de traduções para T_*.ini. | — | unknown |
| `docs/dll/estudos/json_to_ini_chinese.py` | json_to_ini_chinese.py — Gera T_*.ini com chinês Big5 como chave. | — | write |
| `docs/dll/estudos/json_to_ini_original.py` | json_to_ini_original.py — Gera T_*.ini no formato original (ID/PT/Desc) | — | write |
| `docs/dll/estudos/map_db.py` | map_db.py — Mapeia todos os arquivos C_*.ini e extrai textos traduzíveis. | — | unknown |
| `docs/dll/estudos/map_translate.py` | map_translate.py — Mapeia todos os arquivos T_*.ini e extrai traduções. | — | unknown |
| `docs/dll/estudos/mt_batch.py` | mt_batch.py — Traduz faltantes_desc.json via MyMemory com blindagem de tokens. | — | unknown |
| `docs/dll/include/hashmap.h` | hashmap.h — Hash map FNV-1a (port do Violet.dll) ifndef HASHMAP_H define HASHMAP_H | — | unknown |
| `docs/dll/include/hook_install.h` | hook_install.h — Instalador de hooks JMP patch (port do Violet.dll) ifndef HOOK_INSTALL_H define HOOK_INSTALL_H | — | write |
| `docs/dll/include/ini_parser.h` | ini_parser.h — Parser de INI pipe-delimited (port do Violet.dll) ifndef INI_PARSER_H define INI_PARSER_H | — | unknown |
| `docs/dll/include/log.h` | log.h — Sistema de log da makai.dll ifndef LOG_H define LOG_H | — | unknown |
| `docs/dll/include/makai.h` | makai.h — Header principal da Makai.dll (port do Violet) ifndef MAKAI_H define MAKAI_H | — | unknown |
| `docs/dll/include/text_hooks.h` | text_hooks.h — Hooks de interceptação de texto (port do Violet.dll) ifndef TEXT_HOOKS_H define TEXT_HOOKS_H | — | unknown |
| `docs/dll/include/translation_loader.h` | translation_loader.h — Carregador de arquivos T_*.ini (port do Violet.dll) ifndef TRANSLATION_LOADER_H define TRANSLATION_LOADER_H | — | unknown |
| `docs/dll/include/ui_hooks.h` | ui_hooks.h — Hooks de tradução para UI ifndef UI_HOOKS_H define UI_HOOKS_H | — | unknown |
| `docs/dll/include/violet_hooks.h` | violet_hooks.h — Hooks de display (DrawTextA, SetWindowTextA) ifndef VIOLET_HOOKS_H define VIOLET_HOOKS_H | — | unknown |
| `docs/dll/include/violet_patches.h` | violet_patches.h — Patches diretos de memória (port do Violet.dll) ifndef VIOLET_PATCHES_H define VIOLET_PATCHES_H | — | unknown |
| `docs/dll/makai.def` | makai.def | — | unknown |
| `docs/dll/src/hashmap.c` | hashmap.c — Hash map FNV-1a (port do Violet.dll) Baseado em: FUN_10008990 (FNV-1a hash) FUN_100085c0 (hash map lookup) FUN_100110a0 (hash map insert) FUN_10059880 (hash map insert wrapper) FUN_10061760 (hash rehash) / i… | — | read |
| `docs/dll/src/hook_install.c` | hook_install.c — Instalador de hooks JMP patch (port do Violet.dll) Baseado em FUN_100d9660 (JMP patcher): VirtualProtect(addr, 5, PAGE_EXECUTE_READWRITE, &old) *addr = 0xE9 *(addr+1) = target - addr - 5 VirtualProtect(… | — | write |
| `docs/dll/src/ini_parser.c` | ini_parser.c — Parser de INI pipe-delimited (port do Violet.dll) Baseado em FUN_10062950 (parser de conteúdo INI) Formato: chave/valor// (uma entrada por linha) Separador: '/' para chave/valor, '\n' para fim de linha CO… | — | unknown |
| `docs/dll/src/log.c` | log.c — Sistema de log da makai.dll include "makai.h" include "log.h" | — | unknown |
| `docs/dll/src/makai_dll.c` | makai_dll.c — DllMain principal da Makai.dll (port do Violet.dll) Arquitetura (como o Violet): 1. DLL_PROCESS_ATTACH → instala hooks + carrega traduções 2. Hooks redirecionam funções do EXE para handlers da DLL 3. Tradu… | — | unknown |
| `docs/dll/src/text_hooks.c` | text_hooks.c — Hook CString::assign (RVA 0x9650) com log ponte ARQUITETURA (aprendida com Violet.dll): O jogo GrandFantasia usa CString::assign (0x409650) como funnel point para TODA atribuicao de texto. Quando o jogo q… | — | write |
| `docs/dll/src/translation_loader.c` | translation_loader.c — Carregador de traduções (formato Violet.dll) Formato do lookup.ini: chinês_big5/PT_latim1// O ini_load pega key (chinês) e value (PT) separados por / Resultado: hashmap chinês Big5 → PT Latin-1 /… | — | read |
| `docs/dll/src/ui_hooks.c` | ui_hooks.c — Hooks de tradução para UI NOTA: DrawTextA/SetWindowTextA hooks REMOVIDOS - causavam tela preta. A tradução de UI é feita pelo hook CString::assign (text_hooks.c) que já está funcionando corretamente. Este a… | — | write |
| `docs/dll/src/violet_hooks.c` | violet_hooks.c — Hooks baseados na análise do Violet.dll ESTRATÉGIA: O jogo já tem um sistema de tradução nativo que: 1. Carrega T_*.ini em hashmap (FUN_1005b530) 2. Usa lookup por Big5 char (FUN_100084a0) ou int ID (FU… | — | read |
| `docs/dll/src/violet_patches.c` | violet_patches.c — Patches diretos de memória (port do Violet.dll) Baseado em FUN_100d7db0, FUN_100d7d10, FUN_100d7d60 Replica os patches do Violet para: - Scene Event UI strings (FUN_100dfbc0) - Título da janela (FUN_1… | — | unknown |
| `docs/dll/tools/coverage.py` | coverage.py — Cobertura offline: passa TODO o chinês do DB pelo mesmo algoritmo da DLL (normalize + E1/E2/E3/E4/E5) e lista o que não resolve. Sem abrir o jogo. Uso: python3 tools/coverage.py | — | unknown |
| `docs/dll/tools/extract_ui.py` | extract_ui.py — Extrai textos traduzíveis dos XMLs de UI do GrandFantasia. | — | unknown |
| `docs/dll/tools/miss_decode.py` | miss_decode.py — Lê log/makai-miss.log e mostra os faltantes legíveis. | — | unknown |

### `docs/editor de text iso xxx` (10)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `docs/editor de text iso xxx/abrir_editor.sh` | Editor ISO-8859 — GrandFantasia Abre a ferramenta gráfica de edição de arquivos .ini | `--arquivo` | unknown |
| `docs/editor de text iso xxx/editor_ini_gf.py` | GUI editor .ini GF (tema escuro). | — | write |
| `docs/editor de text iso xxx/tradutor iso 8859/abrir_tradutor.sh` | abrir_tradutor.sh | `--gui` | unknown |
| `docs/editor de text iso xxx/tradutor iso 8859/sanitizar_textindex_sem_acentos.py` | sanitizar_textindex_sem_acentos.py =================================== Corrige o S_TextIndex.ini do servidor usando o C_TextIndex.ini do cliente como fonte de verdade. | `--server`, `--cliente`, `--saida`, `--backup`, `--no-backup` | unknown |
| `docs/editor de text iso xxx/tradutor iso 8859/tradutor_ini_gui.py` | Tradutor em lote dos arquivos .ini do servidor GrandFantasia. Interface grafica para selecionar e traduzir arquivos Big5 -> ISO-8859-1. | — | unknown |
| `docs/editor de text iso xxx/tradutor iso 8859/tradutor_ini_servidor.py` | Tradutor em lote dos arquivos .ini do servidor GrandFantasia. Big5/GB18030 -> ISO-8859-1 (portugues) com deep_translator. | `files`, `--list`, `--delay`, `--gui` | unknown |
| `docs/editor de text iso xxx/tradutor iso 8859/tradutor_iso8859.py` | Tradutor standalone ISO-8859. | `input`, `-o`, `-s`, `-t`, `-e` | write |
| `docs/editor de text iso xxx/tradutor iso 8859/tradutor_v2.py` | Tradutor INI do servidor GrandFantasia. Usa o client DB (C_*.ini) como referencia + local_cache.json + Google Translate. Saida sempre em ISO-8859-1 com CRLF. | `files`, `--delay`, `--gui` | unknown |
| `docs/editor de text iso xxx/tradutor iso 8859/tradutor_v3.py` | Tradutor INI v3 do servidor GrandFantasia. Compara S_*.ini (server, chinês) com C_*.ini (client, português) e cria mapeamento campo a campo. Usa local_cache.json como fallback. Saida: ISO-8859-1 com CRLF. | `files`, `--gui` | write |
| `docs/editor de text iso xxx/tradutor iso 8859/tradutor_v4.py` | Tradutor INI v4 — WORKERS + RESUME + VALIDACAO FINAL. | `files`, `--batch`, `--workers`, `--validate`, `--reset` | unknown |

### `docs/gf-named` (1)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `docs/gf-named/gf-named.c` | ===== StdStringAssign @ 0x00409680 ===== | — | unknown |

### `docs/itens` (450)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/__init__.py` | Universal character encoding detector — 0BSD-licensed rewrite. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/__main__.py` | Allow running chardet as ''python -m chardet''. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/_utils.py` | Internal shared utilities for chardet. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/_version.py` | file generated by vcs-versioning don't change, don't track in version control | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/cli.py` | Command-line interface for chardet. | `files`, `--minimal`, `-l`, `-e`, `-i` | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/detector.py` | UniversalDetector — streaming encoding detection. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/enums.py` | Enumerations for chardet. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/equivalences.py` | Backward-compatibility shim for ''chardet.equivalences''. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/evaluation.py` | Accuracy-evaluation tables and predicates. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/models/__init__.py` | Model loading and bigram scoring utilities. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/output_names.py` | Public-API encoding-name remapping. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/pipeline/__init__.py` | Detection pipeline stages and shared types. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/pipeline/ascii.py` | Stage 1c: Pure ASCII detection (with null-separator tolerance). | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/pipeline/binary.py` | Stage 0: Binary content detection. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/pipeline/bom.py` | Stage 1a: BOM (Byte Order Mark) detection. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/pipeline/confusion.py` | Confusion group resolution for similar single-byte encodings. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/pipeline/escape.py` | Early detection of escape-sequence-based encodings (ISO-2022, HZ-GB-2312, UTF-7). | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/pipeline/language.py` | Three-tier language detection for filling DetectionResult languages. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/pipeline/magic.py` | Magic number detection for binary file types. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/pipeline/markup.py` | Stage 1b: charset declaration extraction (HTML/XML/PEP 263). | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/pipeline/orchestrator.py` | Pipeline orchestrator — runs all detection stages in sequence. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/pipeline/postprocess.py` | Stage 13: post-processing rank corrections. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/pipeline/statistical.py` | Stage 3: Statistical bigram scoring. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/pipeline/structural.py` | Stage 2b: Multi-byte structural probing. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/pipeline/utf1632.py` | Stage 1a+: UTF-16/UTF-32 detection for data without BOM. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/pipeline/utf8.py` | Stage 1d: UTF-8 structural validation. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/pipeline/validity.py` | Stage 2a: Byte sequence validity filtering. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/registry.py` | Encoding registry with metadata for all supported encodings. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/chardet/universaldetector.py` | Backward-compatibility stub for ''chardet.universaldetector''. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/__main__.py` | Remove '' and current working directory from the first entry of sys.path, if present to avoid using current directory in pip commands check, freeze, install, list and show, when invoked as python -m pip <command> | — | write |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/__pip-runner__.py` | Execute exactly this copy of pip, within a different environment. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/__init__.py` | init_logging() must be called before any call to logging.getLogger() which happens at import of most modules. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/build_env.py` | Build Environment used for isolation during sdist building | — | build |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/cache.py` | Cache Management | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/cli/__init__.py` | Subpackage containing all of pip's command line interface related code | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/cli/autocompletion.py` | Logic that powers autocompletion installed by ''pip completion''. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/cli/base_command.py` | Base Command class, and related routines | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/cli/cmdoptions.py` | shared options and groups | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/cli/command_context.py` | command_context.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/cli/index_command.py` | Contains command classes which may interact with an index / the network. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/cli/main.py` | Primary application entrypoint. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/cli/main_parser.py` | A single place for constructing and exposing the main parser | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/cli/parser.py` | Base option parser setup | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/cli/progress_bars.py` | progress_bars.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/cli/req_command.py` | Contains the RequirementCommand base class. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/cli/spinners.py` | spinners.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/cli/status_codes.py` | status_codes.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/commands/__init__.py` | Package containing all pip commands | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/commands/cache.py` | cache.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/commands/check.py` | check.py | — | read |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/commands/completion.py` | pip {shell} completion start{script}# pip {shell} completion end | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/commands/configuration.py` | configuration.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/commands/debug.py` | debug.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/commands/download.py` | download.py | — | network |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/commands/freeze.py` | freeze.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/commands/hash.py` | hash.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/commands/help.py` | 'pip help' with no args is handled by pip.__init__.parseopt() | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/commands/index.py` | index.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/commands/inspect.py` | inspect.py | — | read |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/commands/install.py` | Eagerly import self_outdated_check to avoid crashes. Otherwise, this module would be imported *after* pip was replaced, resulting in crashes if the new self_outdated_check module was incompatible with the rest of pip th… | — | write |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/commands/list.py` | list.py | — | read |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/commands/lock.py` | lock.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/commands/search.py` | search.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/commands/show.py` | This logic is from PEP 753 (Well-known Project URLs in Metadata). | — | read |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/commands/uninstall.py` | uninstall.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/commands/wheel.py` | wheel.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/configuration.py` | Configuration management setup | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/distributions/__init__.py` | Editable requirements will always be source distributions. They use the legacy logic until we create a modern standard for them. | — | write |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/distributions/base.py` | base.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/distributions/installed.py` | installed.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/distributions/sdist.py` | sdist.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/distributions/wheel.py` | wheel.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/exceptions.py` | Exceptions used throughout package. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/index/__init__.py` | Index interaction code | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/index/collector.py` | The main purpose of this module is to expose LinkCollector.collect_sources(). | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/index/package_finder.py` | Routines related to PyPI, indexes | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/index/sources.py` | sources.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/locations/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/locations/_distutils.py` | Locations where we look for configs, install stuff, etc | — | write |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/locations/_sysconfig.py` | Notes on _infer_* functions. Unfortunately ''get_default_scheme()'' didn't exist before 3.10, so there's no way to ask things like "what is the '_prefix' scheme on this platform". These functions try to answer that with… | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/locations/base.py` | Application Directories | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/main.py` | main.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/metadata/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/metadata/_json.py` | Extracted from https://github.com/pfmoore/pkg_metadata | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/metadata/base.py` | base.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/metadata/importlib/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/metadata/importlib/_compat.py` | _compat.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/metadata/importlib/_dists.py` | _dists.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/metadata/importlib/_envs.py` | _envs.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/metadata/pkg_resources.py` | pkg_resources.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/models/__init__.py` | A package that contains models that represent entities. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/models/candidate.py` | candidate.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/models/direct_url.py` | PEP 610 | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/models/format_control.py` | format_control.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/models/index.py` | This is part of a temporary hack used to block installs of PyPI packages which depend on external urls only necessary until PyPI can block such packages themselves | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/models/installation_report.py` | PEP 610 json for the download URL. download_info.archive_info.hashes may be absent when the requirement was installed from the wheel cache and the cache entry was populated by an older pip version that did not record or… | — | network |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/models/link.py` | link.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/models/release_control.py` | release_control.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/models/scheme.py` | For types associated with installation schemes. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/models/search_scope.py` | search_scope.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/models/selection_prefs.py` | Don't include an allow_yanked default value to make sure each call site considers whether yanked releases are allowed. This also causes that decision to be made explicit in the calling code, which helps | — | build |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/models/target_python.py` | target_python.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/models/wheel.py` | Represents a wheel file and provides access to the various parts of the name that have meaning. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/network/__init__.py` | Contains purely network-related utilities. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/network/auth.py` | Network Authentication Helpers | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/network/cache.py` | HTTP cache implementation. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/network/download.py` | Download files with progress indicators. | — | network |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/network/lazy_wheel.py` | Lazy ZIP over HTTP | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/network/session.py` | PipSession and supporting code, containing all pip-specific network request configuration and behavior. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/network/utils.py` | The following comments and HTTP headers were originally added by Donald Stufft in git commit 22c562429a61bb77172039e480873fb239dd8c03. We use Accept-Encoding: identity here because requests defaults to accepting compres… | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/network/xmlrpc.py` | xmlrpclib.Transport implementation | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/operations/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/operations/build/__init__.py` | __init__.py | — | build |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/operations/build/build_tracker.py` | Save values from the target and change them. | — | build |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/operations/build/metadata.py` | Metadata generation logic for source distributions. | — | build |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/operations/build/metadata_editable.py` | Metadata generation logic for source distributions. | — | build |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/operations/build/wheel.py` | wheel.py | — | build |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/operations/build/wheel_editable.py` | wheel_editable.py | — | build |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/operations/check.py` | Validation of dependencies of packages | — | read |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/operations/freeze.py` | freeze.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/operations/install/__init__.py` | For modules related to installing packages. | — | write |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/operations/install/wheel.py` | Support for installing and building the "wheel" binary package format. | — | write |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/operations/prepare.py` | Prepares a distribution for installation | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/pyproject.py` | pyproject.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/req/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/req/constructors.py` | Backing implementation for InstallRequirement's various constructors | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/req/pep723.py` | pep723.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/req/req_dependency_group.py` | req_dependency_group.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/req/req_file.py` | Requirements file parsing | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/req/req_install.py` | req_install.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/req/req_set.py` | req_set.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/req/req_uninstall.py` | req_uninstall.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/resolution/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/resolution/base.py` | base.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/resolution/legacy/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/resolution/legacy/resolver.py` | Dependency Resolution | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/resolution/resolvelib/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/resolution/resolvelib/base.py` | base.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/resolution/resolvelib/candidates.py` | candidates.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/resolution/resolvelib/factory.py` | factory.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/resolution/resolvelib/found_candidates.py` | Utilities to lazily create and visit candidates found. | — | write |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/resolution/resolvelib/provider.py` | provider.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/resolution/resolvelib/reporter.py` | reporter.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/resolution/resolvelib/requirements.py` | requirements.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/resolution/resolvelib/resolver.py` | resolver.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/self_outdated_check.py` | self_outdated_check.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/_jaraco_text.py` | Functions brought over from jaraco.text. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/_log.py` | Customize logging | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/appdirs.py` | This code wraps the vendored appdirs module to so the return values are compatible for the current pip code base. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/compat.py` | Stuff that differs in different Python versions and platform distributions. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/compatibility_tags.py` | Generate and work with PEP 425 Compatibility Tags. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/datetime.py` | For when pip wants to check the date or time. | — | read |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/deprecation.py` | A module that implements tooling to enable easy warnings about deprecations. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/direct_url_helpers.py` | direct_url_helpers.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/egg_link.py` | egg_link.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/entrypoints.py` | entrypoints.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/filesystem.py` | If we don't have a way to check the effective uid of this process, then we'll just assume that we own the directory. | — | read |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/filetypes.py` | Filetype information. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/glibc.py` | os.confstr is quite a bit faster than ctypes.DLL. It's also less likely to be broken or missing. This strategy is used in the standard library platform module: https://github.com/python/cpython/blob/fcf1d003bf4f0100c9d0… | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/hashes.py` | The recommended hash algo of the moment. Change this whenever the state of the art changes; it won't hurt backward compatibility. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/logging.py` | logging.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/misc.py` | misc.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/packaging.py` | The package provides no information | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/pylock.py` | pylock.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/retry.py` | retry.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/subprocess.py` | Check for list instead of CommandArgs since CommandArgs is only known during type-checking. | — | read |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/temp_dir.py` | Kinds of temporary directories. Only needed for ones that are globally-managed. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/unpacking.py` | Utilities related archives. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/urls.py` | According to RFC 8089, same as empty authority. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/virtualenv.py` | pypa/virtualenv case | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/utils/wheel.py` | Support functions for working with wheel files. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/vcs/__init__.py` | Expose a limited set of classes and functions so callers outside of the vcs package don't need to import deeper than 'pip._internal.vcs'. (The test directory may still need to import from a vcs sub-package.) Import all… | — | write |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/vcs/bazaar.py` | bazaar.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/vcs/git.py` | git.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/vcs/mercurial.py` | mercurial.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/vcs/subversion.py` | subversion.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/vcs/versioncontrol.py` | Handles all VCS (version control) support | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_internal/wheel_builder.py` | Orchestrator for building wheels from InstallRequirements. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/__init__.py` | pip._vendor is for vendoring dependencies of pip to prevent needing pip to depend on something external. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/cachecontrol/__init__.py` | CacheControl import Interface. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/cachecontrol/_cmd.py` | SPDX-FileCopyrightText: 2015 Eric Larson SPDX-License-Identifier: Apache-2.0 | `url` | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/cachecontrol/adapter.py` | SPDX-FileCopyrightText: 2015 Eric Larson SPDX-License-Identifier: Apache-2.0 | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/cachecontrol/cache.py` | The cache object API for implementing caches. The default is a thread safe in-memory dictionary. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/cachecontrol/caches/__init__.py` | SPDX-FileCopyrightText: 2015 Eric Larson SPDX-License-Identifier: Apache-2.0 | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/cachecontrol/caches/file_cache.py` | SPDX-FileCopyrightText: 2015 Eric Larson SPDX-License-Identifier: Apache-2.0 | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/cachecontrol/caches/redis_cache.py` | SPDX-FileCopyrightText: 2015 Eric Larson SPDX-License-Identifier: Apache-2.0 | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/cachecontrol/controller.py` | The httplib2 algorithms ported for use with requests. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/cachecontrol/filewrapper.py` | SPDX-FileCopyrightText: 2015 Eric Larson SPDX-License-Identifier: Apache-2.0 | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/cachecontrol/heuristics.py` | SPDX-FileCopyrightText: 2015 Eric Larson SPDX-License-Identifier: Apache-2.0 | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/cachecontrol/serialize.py` | SPDX-FileCopyrightText: 2015 Eric Larson SPDX-License-Identifier: Apache-2.0 | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/cachecontrol/wrapper.py` | SPDX-FileCopyrightText: 2015 Eric Larson SPDX-License-Identifier: Apache-2.0 | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/certifi/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/certifi/__main__.py` | __main__.py | `-c` | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/certifi/core.py` | certifi.py ~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/distlib/__init__.py` | -*- coding: utf-8 -*- Copyright (C) 2012-2024 Vinay Sajip. Licensed to the Python Software Foundation under a contributor agreement. See LICENSE.txt and CONTRIBUTORS.txt. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/distlib/compat.py` | -*- coding: utf-8 -*- Copyright (C) 2013-2017 Vinay Sajip. Licensed to the Python Software Foundation under a contributor agreement. See LICENSE.txt and CONTRIBUTORS.txt. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/distlib/resources.py` | -*- coding: utf-8 -*- Copyright (C) 2013-2017 Vinay Sajip. Licensed to the Python Software Foundation under a contributor agreement. See LICENSE.txt and CONTRIBUTORS.txt. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/distlib/scripts.py` | -*- coding: utf-8 -*- Copyright (C) 2013-2023 Vinay Sajip. Licensed to the Python Software Foundation under a contributor agreement. See LICENSE.txt and CONTRIBUTORS.txt. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/distlib/util.py` | Copyright (C) 2012-2023 The Python Software Foundation. See LICENSE.txt and CONTRIBUTORS.txt. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/distro/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/distro/__main__.py` | __main__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/distro/distro.py` | The ''distro'' package (''distro'' stands for Linux Distribution) provides information about the Linux distribution it runs on, such as a reliable machine-readable distro ID, or version information. | `--json`, `--root-dir` | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/idna/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/idna/codec.py` | codec.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/idna/compat.py` | compat.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/idna/core.py` | core.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/idna/idnadata.py` | This file is automatically generated by tools/idna-data | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/idna/intranges.py` | Given a list of integers, made up of (hopefully) a small number of long runs of consecutive integers, compute a representation of the form ((start1, end1), (start2, end2) ...). Then answer the question "was x present in… | — | read |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/idna/package_data.py` | package_data.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/idna/uts46data.py` | This file is automatically generated by tools/idna-data vim: set fileencoding=utf-8 : | — | write |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/msgpack/__init__.py` | ruff: noqa: F401 | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/msgpack/exceptions.py` | Deprecated. Use ValueError instead | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/msgpack/ext.py` | ext.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/msgpack/fallback.py` | Fallback pure Python implementation of msgpack | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/__init__.py` | This file is dual licensed under the terms of the Apache License, Version 2.0, and the BSD License. See the LICENSE file in the root of this repository for complete details. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/_elffile.py` | ELF file parser. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/_manylinux.py` | 'os.PathLike' not a generic type until Python 3.9, so sticking with 'str' as the type for 'path' until then. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/_musllinux.py` | PEP 656 support. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/_parser.py` | Handwritten parser of dependency specifiers. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/_structures.py` | Backward-compatibility shim for unpickling Version objects serialized before packaging 26.1. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/_tokenizer.py` | , | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/dependency_groups.py` | ----------- Error Types ----------- | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/direct_url.py` | direct_url.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/errors.py` | errors.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/licenses/__init__.py` | Adapted from: https://github.com/pypa/hatch/blob/5352e44/backend/src/hatchling/licenses/parse.py MIT License Copyright (c) 2017-present Ofek Lev <oss@ofek.dev> Permission is hereby granted, free of charge, to any person… | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/licenses/_spdx.py` | _spdx.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/markers.py` | This file is dual licensed under the terms of the Apache License, Version 2.0, and the BSD License. See the LICENSE file in the root of this repository for complete details. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/metadata.py` | metadata.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/pylock.py` | pylock.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/requirements.py` | This file is dual licensed under the terms of the Apache License, Version 2.0, and the BSD License. See the LICENSE file in the root of this repository for complete details. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/specifiers.py` | .. testsetup:: | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/tags.py` | This file is dual licensed under the terms of the Apache License, Version 2.0, and the BSD License. See the LICENSE file in the root of this repository for complete details. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/utils.py` | This file is dual licensed under the terms of the Apache License, Version 2.0, and the BSD License. See the LICENSE file in the root of this repository for complete details. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/packaging/version.py` | .. testsetup:: | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pkg_resources/__init__.py` | Package resource API -------------------- | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/platformdirs/__init__.py` | Utilities for determining application-specific dirs. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/platformdirs/__main__.py` | Main entry point. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/platformdirs/android.py` | Android. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/platformdirs/api.py` | Base API. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/platformdirs/macos.py` | macOS. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/platformdirs/unix.py` | Unix. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/platformdirs/version.py` | file generated by setuptools-scm don't change, don't track in version control | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/platformdirs/windows.py` | Windows. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/__init__.py` | Pygments ~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/__main__.py` | pygments.__main__ ~~~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/console.py` | pygments.console ~~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/filter.py` | pygments.filter ~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/filters/__init__.py` | pygments.filters ~~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/formatter.py` | pygments.formatter ~~~~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/formatters/__init__.py` | pygments.formatters ~~~~~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/formatters/_mapping.py` | Automatically generated by scripts/gen_mapfiles.py. DO NOT EDIT BY HAND; run 'tox -e mapfiles' instead. | — | write |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/lexer.py` | pygments.lexer ~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/lexers/__init__.py` | pygments.lexers ~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/lexers/_mapping.py` | Automatically generated by scripts/gen_mapfiles.py. DO NOT EDIT BY HAND; run 'tox -e mapfiles' instead. | — | write |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/lexers/python.py` | pygments.lexers.python ~~~~~~~~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/modeline.py` | pygments.modeline ~~~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/plugin.py` | pygments.plugin ~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/regexopt.py` | pygments.regexopt ~~~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/scanner.py` | pygments.scanner ~~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/sphinxext.py` | pygments.sphinxext ~~~~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/style.py` | pygments.style ~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/styles/__init__.py` | pygments.styles ~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/styles/_mapping.py` | Automatically generated by scripts/gen_mapfiles.py. DO NOT EDIT BY HAND; run 'tox -e mapfiles' instead. | — | write |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/token.py` | pygments.token ~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/unistring.py` | pygments.unistring ~~~~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pygments/util.py` | pygments.util ~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pyproject_hooks/__init__.py` | Wrappers to call pyproject.toml-based build backend hooks. | — | build |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pyproject_hooks/_impl.py` | _impl.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pyproject_hooks/_in_process/__init__.py` | This is a subpackage because the directory is on sys.path for _in_process.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/pyproject_hooks/_in_process/_in_process.py` | This is invoked in a subprocess to call the build backend hooks. | — | build |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/requests/__init__.py` | Requests HTTP Library ~~~~~~~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/requests/__version__.py` | .-. .-. .-. . . .-. .-. .-. .-. /( /- /./ / / /- '-. / '-. ' ' '-' '-'.'-' '-' '-' ' '-' | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/requests/_internal_utils.py` | requests._internal_utils ~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/requests/adapters.py` | requests.adapters ~~~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/requests/api.py` | requests.api ~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/requests/auth.py` | requests.auth ~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/requests/certs.py` | requests.certs ~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/requests/compat.py` | requests.compat ~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/requests/cookies.py` | requests.cookies ~~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/requests/exceptions.py` | requests.exceptions ~~~~~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/requests/help.py` | Module containing bug report helper(s). | — | read |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/requests/hooks.py` | requests.hooks ~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/requests/models.py` | requests.models ~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/requests/packages.py` | This code exists for backwards compatibility reasons. I don't like it either. Just look the other way. :) | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/requests/sessions.py` | requests.sessions ~~~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/requests/status_codes.py` | The ''codes'' object defines a mapping from common names for HTTP statuses to their numerical codes, accessible either as attributes or as dictionary items. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/requests/structures.py` | requests.structures ~~~~~~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/requests/utils.py` | requests.utils ~~~~~~~~~~~~~~ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/resolvelib/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/resolvelib/providers.py` | providers.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/resolvelib/reporters.py` | reporters.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/resolvelib/resolvers/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/resolvelib/resolvers/abstract.py` | abstract.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/resolvelib/resolvers/criterion.py` | 'information' is a collection of 'RequirementInformation' pairs. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/resolvelib/resolvers/exceptions.py` | exceptions.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/resolvelib/resolvers/resolution.py` | resolution.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/resolvelib/structs.py` | structs.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/__init__.py` | Rich text and beautiful formatting in the terminal. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/__main__.py` | __main__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_cell_widths.py` | Auto generated by make_terminal_widths.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_emoji_codes.py` | _emoji_codes.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_emoji_replace.py` | _emoji_replace.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_export_format.py` | _export_format.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_extension.py` | prevent circular import | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_fileno.py` | 'fileno' is documented as potentially raising a OSError Alas, from the issues, there are so many poorly implemented file-like objects, that 'fileno()' can raise just about anything. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_inspect.py` | _inspect.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_log_render.py` | _log_render.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_loop.py` | _loop.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_null_file.py` | _null_file.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_palettes.py` | Taken from https://en.wikipedia.org/wiki/ANSI_escape_code (Windows 10 column) | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_pick.py` | values (bool): Any number of boolean or None values. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_ratio.py` | Size of edge or None for yet to be determined | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_spinners.py` | Spinners are from: * cli-spinners: MIT License Copyright (c) Sindre Sorhus <sindresorhus@gmail.com> (sindresorhus.com) Permission is hereby granted, free of charge, to any person obtaining a copy of this software and as… | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_stack.py` | _stack.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_timer.py` | Timer context manager, only used in debug. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_win32_console.py` | Light wrapper around the Win32 Console API - this module should only be imported on Windows | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_windows.py` | _windows.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_windows_renderer.py` | _windows_renderer.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/_wrap.py` | _wrap.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/abc.py` | abc.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/align.py` | align.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/ansi.py` | ansi.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/bar.py` | There are left-aligned characters for 1/8 to 7/8, but the right-aligned characters exist only for 1/8 and 4/8. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/box.py` | box.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/cells.py` | Ranges of unicode ordinals that produce a 1-cell wide character This is non-exhaustive, but covers most common Western characters | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/color.py` | color.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/color_triplet.py` | color_triplet.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/columns.py` | columns.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/console.py` | console.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/constrain.py` | constrain.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/containers.py` | containers.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/control.py` | control.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/default_styles.py` | default_styles.py | `--html` | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/diagnose.py` | diagnose.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/emoji.py` | emoji.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/errors.py` | errors.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/file_proxy.py` | file_proxy.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/filesize.py` | Functions for reporting filesizes. Borrowed from https://github.com/PyFilesystem/pyfilesystem2 | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/highlighter.py` | highlighter.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/json.py` | Pretty print json | `path`, `-i` | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/jupyter.py` | jupyter.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/layout.py` | layout.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/live.py` | Can be replaced with 'from typing import Self' in Python 3.11+ | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/live_render.py` | live_render.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/logging.py` | logging.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/markup.py` | markup.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/measure.py` | measure.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/padding.py` | padding.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/pager.py` | pager.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/palette.py` | palette.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/panel.py` | panel.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/pretty.py` | pretty.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/progress.py` | progress.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/progress_bar.py` | Number of characters before 'pulse' animation repeats | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/prompt.py` | prompt.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/protocol.py` | protocol.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/region.py` | region.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/repr.py` | repr.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/rule.py` | , | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/scope.py` | , | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/screen.py` | renderables: "RenderableType", | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/segment.py` | segment.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/spinner.py` | , | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/status.py` | , | — | read |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/style.py` | Style instances and style definitions are often interchangeable | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/styled.py` | styled.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/syntax.py` | Render syntax to the console with Rich | `path`, `-c`, `-i`, `-l`, `-w` | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/table.py` | table.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/terminal_theme.py` | terminal_theme.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/text.py` | text.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/theme.py` | theme.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/themes.py` | themes.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/traceback.py` | traceback.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/rich/tree.py` | tree.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/tomli/__init__.py` | SPDX-License-Identifier: MIT SPDX-FileCopyrightText: 2021 Taneli Hukkinen Licensed to PSF under a Contributor Agreement. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/tomli/_parser.py` | SPDX-License-Identifier: MIT SPDX-FileCopyrightText: 2021 Taneli Hukkinen Licensed to PSF under a Contributor Agreement. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/tomli/_re.py` | SPDX-License-Identifier: MIT SPDX-FileCopyrightText: 2021 Taneli Hukkinen Licensed to PSF under a Contributor Agreement. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/tomli/_types.py` | SPDX-License-Identifier: MIT SPDX-FileCopyrightText: 2021 Taneli Hukkinen Licensed to PSF under a Contributor Agreement. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/tomli_w/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/tomli_w/_writer.py` | _writer.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/truststore/__init__.py` | Verify certificates using native system trust stores | — | read |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/truststore/_api.py` | From typeshed/stdlib/ssl.pyi | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/truststore/_macos.py` | _macos.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/truststore/_openssl.py` | candidates based on https://github.com/tiran/certifi-system-store by Christian Heimes | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/truststore/_ssl_constants.py` | Hold on to the original class so we can create it consistently even if we inject our own SSLContext into the ssl module. | — | write |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/truststore/_windows.py` | _windows.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/__init__.py` | Python HTTP library with thread-safe connection pooling, file post support, user friendly, and more | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/_base_connection.py` | TODO: Remove this in favor of a better HTTP request/response lifecycle tracking. | — | write |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/_collections.py` | We can only import Protocol if TYPE_CHECKING because it's a development dependency, and is not available at runtime. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/_request_methods.py` | _request_methods.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/_version.py` | file generated by setuptools-scm don't change, don't track in version control | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/connection.py` | connection.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/connectionpool.py` | connectionpool.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/contrib/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/contrib/emscripten/__init__.py` | override connection classes to use emscripten specific classes n.b. mypy complains about the overriding of classes below if it isn't ignored | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/contrib/emscripten/connection.py` | use http.client.HTTPException for consistency with non-emscripten | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/contrib/emscripten/fetch.py` | Support for streaming http requests in emscripten. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/contrib/emscripten/request.py` | request.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/contrib/emscripten/response.py` | response.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/contrib/pyopenssl.py` | Module for using pyOpenSSL as a TLS backend. This module was relevant before the standard library ''ssl'' module supported SNI, but now that we've dropped support for Python 2.7 all relevant Python versions support SNI… | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/contrib/socks.py` | This module contains provisional support for SOCKS proxies from within urllib3. This module supports SOCKS4, SOCKS4A (an extension of SOCKS4), and SOCKS5. To enable its functionality, either install PySocks or install t… | — | write |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/exceptions.py` | Base Exceptions | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/fields.py` | fields.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/filepost.py` | filepost.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/http2/__init__.py` | First check if h2 version is valid | — | read |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/http2/connection.py` | connection.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/http2/probe.py` | By the end of this block we know that _cache_[values,locks] is available. | — | read |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/poolmanager.py` | poolmanager.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/response.py` | response.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/util/__init__.py` | For backwards compatibility, provide imports that used to be here. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/util/connection.py` | This function is copied from socket.py in the Python 2.7 standard library test suite. Added to its signature is only 'socket_options'. One additional modification is that we avoid binding to IPv6 servers discovered in D… | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/util/proxy.py` | If we're not using a proxy, no way to use a tunnel. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/util/request.py` | Pass as a value within ''headers'' to skip emitting some HTTP headers that are added automatically. The only headers that are supported are ''Accept-Encoding'', ''Host'', and ''User-Agent''. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/util/response.py` | Check 'isclosed()' first, in case Python3 doesn't set 'closed'. GH Issue #928 | — | write |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/util/retry.py` | retry.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/util/ssl_.py` | Maps the length of a digest to a possible hash function producing this digest | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/util/ssl_match_hostname.py` | The match_hostname() function from Python 3.5, essential when using SSL. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/util/ssltransport.py` | ssltransport.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/util/timeout.py` | This value should never be passed to socket.settimeout() so for safety we use a -1. socket.settimout() raises a ValueError for negative values. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/util/url.py` | We only want to normalize urls with an HTTP(S) scheme. urllib3 infers URLs without a scheme (None) to be http. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/util/util.py` | util.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/.venv/lib/python3.14/site-packages/pip/_vendor/urllib3/util/wait.py` | How should we wait on sockets? There are two types of APIs you can use for waiting on sockets: the fancy modern stateful APIs like epoll/kqueue, and the older stateless APIs like select/poll. The stateful APIs are more… | — | unknown |
| `docs/itens/arquivados/GFEditor-main/launch_gfeditor_gui.py` | Launcher for GF Editor GUI (runs package from src). | — | unknown |
| `docs/itens/arquivados/GFEditor-main/src/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/src/cli.py` | CLI for src-based package. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/src/gfio.py` | IO utilities for GF Editor (in src package). | — | unknown |
| `docs/itens/arquivados/GFEditor-main/src/gui.py` | Minimal GUI for GF Editor using PySide6. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/src/modules/__init__.py` | Package for GUI modules. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/src/modules/items/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/src/modules/items/flags.py` | Item Flags and Enumerations for Grand Fantasia. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/src/modules/items/model.py` | model.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/src/modules/items/panel.py` | Professional Item Editor Panel with Tabs and Advanced Features. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/src/modules/items/reader.py` | Default header (based on documentation). Each comma in the docs is a pipe | — | unknown |
| `docs/itens/arquivados/GFEditor-main/src/modules/items/test_flags.py` | Examples and tests for item flags decoding. | — | unknown |
| `docs/itens/arquivados/GFEditor-main/src/modules/items/translate.py` | -*- coding: utf-8 -*- | — | unknown |
| `docs/itens/arquivados/GFEditor-main/src/modules/items/writer.py` | Ensure directories exist | — | unknown |
| `docs/itens/arquivados/GFEditor-main/src/modules/monsters/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/src/modules/npcs/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/src/modules/shops/__init__.py` | __init__.py | — | unknown |
| `docs/itens/arquivados/GFEditor-main/src/translate.py` | -*- coding: utf-8 -*- -*- coding: utf-8 -*- | — | unknown |
| `docs/itens/arquivados/GFEditor-main/tools/_test_gui_start.py` | ensure src/ is importable | — | unknown |
| `docs/itens/arquivados/GFEditor-main/tools/_test_translate_append.py` | load (file does not exist) | — | unknown |
| `docs/itens/arquivados/GFEditor-main/tools/_test_translate_pipe.py` | ensure src package importable | — | unknown |
| `docs/itens/arquivados/GFEditor-main/tools/_test_translate_pipe_ascii.py` | ensure src package importable | — | unknown |
| `docs/itens/arquivados/GrandFantasia-AlqTool-main/gui.py` | optional Pillow import for .dds support at runtime | — | unknown |
| `docs/itens/arquivados/GrandFantasia-AlqTool-main/itemdb.py` | Read raw bytes and attempt to pick the best encoding by sampling | — | read |
| `docs/itens/arquivados/GrandFantasia-AlqTool-main/main.py` | if running in a virtual environment, sys.base_prefix will differ from sys.prefix | — | unknown |
| `docs/itens/arquivados/GrandFantasia-AlqTool-main/model.py` | default data: 8 days x 40 slots (dia 0 = Especial, dias 1..7 = segunda..domingo) | — | unknown |

### `docs/servidor-761-traducao` (37)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `docs/servidor-761-traducao/estudos 0.1/761/docs/estudo-074-vs-761/artefatos-exe/DecompileAll.java` | Decompila TODAS as funções do binário carregado para um único .c (pseudo-código-fonte) @category Analysis Saída: $DECOMP_DIR/<nome-do-binario>.c | — | unknown |
| `docs/servidor-761-traducao/estudos 0.1/761/docs/estudo-074-vs-761/artefatos-exe/deep.py` | Estudo profundo dos dois GrandFantasia.exe: PE, seções, imports, PDB, RTTI, recursos. | — | unknown |
| `docs/servidor-761-traducao/estudos 0.1/761/docs/estudo-074-vs-761/artefatos-exe/extract_758.py` | Extração do cliente GF 7.58 (GrandFantasia) por VARREDURA FÍSICA dos .pkg. | — | read |
| `docs/servidor-761-traducao/estudos 0.1/761/docs/estudo-074-vs-761/artefatos-exe/xref.py` | Acha VA de strings (por offset de arquivo) e xrefs (push/mov imm32) no .text dos dois exes. | — | unknown |
| `docs/servidor-761-traducao/estudos 0.1/Violet/descompilado/Violet-exe-hooks.c` | ===== hook 0x0046aa75 [jmp] -> &LAB_100e2280 | — | write |
| `docs/servidor-761-traducao/estudos 0.1/Violet/docs/estudo-violet-dll/artefatos/Violet-exe-hooks.c` | ===== hook 0x0046aa75 [jmp] -> &LAB_100e2280 | — | write |
| `docs/servidor-761-traducao/estudos 0.1/descompilado/Violet-exe-hooks.c` | ===== hook 0x0046aa75 [jmp] -> &LAB_100e2280 | — | write |
| `docs/servidor-761-traducao/estudos 0.1/makai/add_import.py` | add_import.py | — | unknown |
| `docs/servidor-761-traducao/estudos 0.1/makai/build.sh` | Compila as duas DLLs do pacote Makai (PE32, i686-w64-mingw32-gcc). | — | build |
| `docs/servidor-761-traducao/estudos 0.1/makai/makai.c` | makai.dll — boot + framework de traducao do "Grande Fantasia Makai" (761) ========================================================================= Carregada pelo exe "Grande Fantasia Makai.exe" via import estatico (add… | — | write |
| `docs/servidor-761-traducao/estudos 0.1/makai/makai_espiao.c` | MakaiEspiao.dll — ESPIAO de textos do cliente GF 761 (build 758) ================================================================= Carregada pela makai.dll (LoadLibraryA) quando esta na pasta do jogo. NAO traduz nada —… | — | build |
| `docs/servidor-761-traducao/estudos 0.1/makai/make_exe.sh` | Gera o "Grande Fantasia Makai.exe" (exe do jogo + import da makai.dll). Uso: ./make_exe.sh [caminho do GrandFantasia.exe original] Padrao: $HOME/Desktop/761/GrandFantasia.exe | — | write |
| `docs/servidor-761-traducao/estudos 0.1/makai/test_arg.c` | include <windows.h> include <stdio.h> | — | unknown |
| `docs/servidor-761-traducao/estudos 0.1/makai/test_makai.c` | test_makai.c — exe de TESTE: grava a linha de comando que o processo recebeu (depois do hook da makai.dll) e o resultado da checagem EasyFun. Serve para provar, sem abrir o jogo, que: 1) o exe patcheado importa makai.dl… | — | write |
| `docs/servidor-761-traducao/estudos 0.1/tools/disasm.py` | Desmontador x86 (capstone) para PE. Uso: python3 disasm.py <exe> <mode: off/rva/va> <addr> [len] python3 disasm.py <exe> refs <addr_rva> | — | unknown |
| `docs/servidor-761-traducao/estudos 0.1/tools/extract_pe.py` | Extração de PE para estudo: headers, seções, imports, exports, recursos, strings. Uso: python3 extract_pe.py <exe> <outdir> | — | unknown |
| `docs/servidor-761-traducao/estudos 0.1/tools/map_hooks_751_758.py` | Mapeia os hooks da Violet (endereços no exe 751) para o exe 761 (758) por ASSINATURA DE BYTES (AOB) — não por endereço. Saída: TSV va_751 / tipo / handler / status / va_761_candidato | — | read |
| `docs/servidor-761-traducao/estudos 0.1/tradução/trad/aplicar_en.py` | Aplica os dicionários EN (trad/EN/*.json) -> T_*.ini em GF/data/Translate-EN. Fluxo: dict -> ficha trans (dst) -> apply (trad_ini_full.py). | — | write |
| `docs/servidor-761-traducao/estudos 0.1/tradução/trad/fill_en.py` | Preenche trad/EN/*.json com as traduções EN criadas (Fase 2 — primeira leva). Chaves = string chinesa exata (como no sheet); valores = tradução EN. | — | unknown |
| `docs/servidor-761-traducao/estudos 0.1/tradução/trad_ini_full.py` | trad_ini_full.py — pipeline de traducao C_*.ini -> T_*.ini (PT/EN/ES) | `--base`, `--out`, `--langs`, `--tables`, `--lang` | unknown |
| `docs/servidor-761-traducao/estudos/761/docs/estudo-074-vs-761/artefatos-exe/DecompileAll.java` | Decompila TODAS as funções do binário carregado para um único .c (pseudo-código-fonte) @category Analysis Saída: $DECOMP_DIR/<nome-do-binario>.c | — | unknown |
| `docs/servidor-761-traducao/estudos/761/docs/estudo-074-vs-761/artefatos-exe/deep.py` | Estudo profundo dos dois GrandFantasia.exe: PE, seções, imports, PDB, RTTI, recursos. | — | unknown |
| `docs/servidor-761-traducao/estudos/761/docs/estudo-074-vs-761/artefatos-exe/extract_758.py` | Extração do cliente GF 7.58 (GrandFantasia) por VARREDURA FÍSICA dos .pkg. | — | read |
| `docs/servidor-761-traducao/estudos/761/docs/estudo-074-vs-761/artefatos-exe/xref.py` | Acha VA de strings (por offset de arquivo) e xrefs (push/mov imm32) no .text dos dois exes. | — | unknown |
| `docs/servidor-761-traducao/estudos/Violet/descompilado/Violet-exe-hooks.c` | ===== hook 0x0046aa75 [jmp] -> &LAB_100e2280 | — | write |
| `docs/servidor-761-traducao/estudos/Violet/docs/estudo-violet-dll/artefatos/Violet-exe-hooks.c` | ===== hook 0x0046aa75 [jmp] -> &LAB_100e2280 | — | write |
| `docs/servidor-761-traducao/estudos/descompilado/Violet-exe-hooks.c` | ===== hook 0x0046aa75 [jmp] -> &LAB_100e2280 | — | write |
| `docs/servidor-761-traducao/estudos/tools/disasm.py` | Desmontador x86 (capstone) para PE. Uso: python3 disasm.py <exe> <mode: off/rva/va> <addr> [len] python3 disasm.py <exe> refs <addr_rva> | — | unknown |
| `docs/servidor-761-traducao/estudos/tools/extract_pe.py` | Extração de PE para estudo: headers, seções, imports, exports, recursos, strings. Uso: python3 extract_pe.py <exe> <outdir> | — | unknown |
| `docs/servidor-761-traducao/estudos/tools/map_hooks_751_758.py` | Mapeia os hooks da Violet (endereços no exe 751) para o exe 761 (758) por ASSINATURA DE BYTES (AOB) — não por endereço. Saída: TSV va_751 / tipo / handler / status / va_761_candidato | — | read |
| `docs/servidor-761-traducao/ferramentas-pt/converte_db.py` | Converte C_*.ini do cliente para CP1252+ASCII sem quebrar o jogo. | `--fonte`, `--original`, `--saida` | write |
| `docs/servidor-761-traducao/ferramentas-pt/corrige_acentos_hkscs.py` | Corrige acentos PT gravados como Big5-HKSCS. | `--fonte` | write |
| `docs/servidor-761-traducao/ferramentas-pt/corrige_dialogue.py` | Corrige o C_Dialogue.ini. | — | write |
| `docs/servidor-761-traducao/ferramentas-pt/patch_exe.py` | Cria o GrandFantasia PT.exe com suporte a traducao PT-BR. | — | write |
| `docs/servidor-761-traducao/ferramentas-pt/sincroniza_anuncios_violet.py` | Aplica templates de anuncio do cliente Violet. | — | write |
| `docs/servidor-761-traducao/ferramentas-pt/sincroniza_spells_violet.py` | Aplica nomes oficiais de habilidades do Violet. | `--fonte`, `--violet`, `--dry-run` | write |
| `docs/servidor-761-traducao/ferramentas-pt/sincroniza_violet.py` | Aplica a terminologia oficial do cliente Violet. | `--fonte`, `--violet`, `--dry-run` | write |

### `tools` (7)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `tools/clang-msvc-fp.sh` | clang-msvc-fp.sh — como clang-msvc.sh, mas COM frame pointer obrigatorio e SEM tail-call (sibling calls). - fno-omit-frame-pointer: os thunks do runtime (0x401060..0x401470) usam frames EBP no original; clang -O2 omite… | `--target` | unknown |
| `tools/clang-msvc.sh` | clang-msvc.sh — wrapper para o compare.py (RECCMP_CC): target MSVC 32-bit + alinhamento de funcao DESATIVADO no FIM da linha (o compare.py poe o flagset -Ox DEPOIS das flags do RECCMP_CC, e -Ox resetaria -falign-functio… | `--target` | read |
| `tools/compare.py` | compare.py — diff reccmp-style: bytes compilados (MinGW .o) vs exe original. | — | read |
| `tools/gf761_tool.py` | gf761_tool.py — ferramenta unica do GrandFantasia.exe (761). | `cmd`, `name`, `--exe`, `--version`, `--in` | unknown |
| `tools/gf_mod_fun401000.c` | gf_mod_fun401000.c — modificacao proposital de FUN_00401000 (0x00401000). Mesma funcao do func3.c (que reconstrui o original byte-a-byte), mas com um limite de tentativas no spinlock: depois de N tentativas, retorna mes… | — | unknown |
| `tools/gf_sweep.py` | gf_sweep.py — varredura reccmp das primeiras N funcoes pequenas do exe. | — | read |
| `tools/run-ci.sh` | Roda a CI local do toolkit (check/fase3/smoke). | `--update-md5s`, `--json`, `--only`, `--skip-compare`, `--version` | build |

### `tools/_ghidra` (7)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `tools/_ghidra/ghidra-scripts/DecompileAll.java` | Decompila TODAS as funções do binário carregado para um único .c (pseudo-código-fonte) @category Analysis Saída: $DECOMP_DIR/<nome-do-binario>.c | — | unknown |
| `tools/_ghidra/ghidra-scripts/DecompileHooks.java` | Decompila APENAS as funções que contêm os hook sites da Violet.dll (lê HOOKS_FILE: "addr\ttipo\thandler" por linha, '#' = comentário) Saída: $DECOMP_DIR/violet-exe-hooks.c (funções completas) $DECOMP_DIR/violet-exe-hook… | — | write |
| `tools/_ghidra/ghidra-scripts/DecompileTargets.java` | Decompila funções-alvo específicas (por endereço) para um único .c Uso headless: -postScript DecompileTargets.java Endereços via env TARGETS_VA (lista separada por vírgula); vazio = alvos padrão. Saída: $DECOMP_DIR/<pro… | — | unknown |
| `tools/_ghidra/ghidra-scripts/DecompileTargets2.java` | Decompila alvos e, para endereços-chave, descobre quem referencia e decompila os referenciadores. Env: TARGETS_VA (hex, vírgula) = funções a decompilar direto. XREFS_VA (hex, vírgula) = endereços (strings/dados) cujos r… | — | unknown |
| `tools/_ghidra/ghidra-scripts/DisableSlowAnalyzers.java` | Desabilita analyzers lentos que travam no exe do jogo (10MB, switches gigantes). O DecompileHooks.java decompila as funções alvo sozinho, então não perdemos nada. @category Analysis | — | unknown |
| `tools/_ghidra/ghidra-scripts/FindSceneStrings.java` | @category GF Finds Scene Event UI strings in GrandFantasia.exe | — | unknown |
| `tools/_ghidra/ghidra-scripts/ReadCodepageStrings.java` | @category GF Lê os bytes nas DAT_00cf15xx (strings do seletor de idioma) no 761 | — | unknown |

### `tools/alquimia` (3)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `tools/alquimia/alq_gerar_db.py` | Gera o DB de alquimia. | — | write |
| `tools/alquimia/alq_recarregar_pre_fabrica.py` | Recarrega a pre-fabrica de alquimia. | — | write |
| `tools/alquimia/alq_restaurar_fabrica.py` | Restaura a fabrica de alquimia. | — | write |

### `tools/analise` (19)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `tools/analise/bloom_probe.py` | bloom_probe.py — sessão Ghidra única (exe750) para a cadeia do Bloom. | — | read |
| `tools/analise/callers_probe.py` | callers_probe.py — mapeia quem chama InitGameLocales (0x5f0980) e TLoader_Branch (0xba0bd0) no projeto exe761: referencias de codigo e de dados, funcao contendo cada call, callers um nivel acima, e decompila os principa… | — | read |
| `tools/analise/compare.py` | Compara DBs/arquivos e gera diff. | — | read |
| `tools/analise/converter_761.py` | converter_761.py — O CONVERSOR (ideia do usuário): pega registros do 761 e REESCREVE para a forma que o binário 2023 aceita. | — | unknown |
| `tools/analise/dbloaders_probe.py` | dbloaders_probe.py — decompila loaders auxiliares do LoadAllGameDB e resume o contrato de cada um (strings .ini, calls para TLoader_Branch / FUN_00bbbe80, padrao C_*/T_*). | — | unknown |
| `tools/analise/diff_fields.py` | diff_fields.py — compara campo a campo um registro PASSANTE (7808, do pre) com os FALHANTES (7807, 7817 do oficial). | — | unknown |
| `tools/analise/fingerprint_sitem.py` | fingerprint_sitem.py — para cada id novo, lista campos cujo valor nunca ocorre na MESMA posicao em nenhum registro do pre (candidatos a dado novo que o binario velho nao suporta). | — | unknown |
| `tools/analise/gf_sweep.py` | gf_sweep.py — varredura reccmp das primeiras N funcoes pequenas do exe. | — | read |
| `tools/analise/importar_cliente.py` | Importa assets do cliente para o DB/site. | — | write |
| `tools/analise/map_kb.py` | Mapeia a knowledge base (KB) de mapas. | `--src`, `--dst`, `--out`, `--cfg`, `--names` | read |
| `tools/analise/mask_readers_probe.py` | mask_readers_probe.py — decompila as funcoes candidatas a lerem o bitmask de regiao (store em *(dlg+0x58)+4 pelo DlgSceneDispatch @0x5f0d47). | — | unknown |
| `tools/analise/mesclar_assets_bruto.py` | Mescla assets de um extrator bruto (_bruto) numa arvore de cliente extraida. | `--bruto`, `--manifesto`, `--catalogo`, `--mapa-crc`, `--dest` | unknown |
| `tools/analise/migrar_100.py` | migrar_100.py — executa a migração 761 → nosso (lotes B, A, C) para o 100%. | — | unknown |
| `tools/analise/render_faltantes.py` | render_faltantes.py — renderiza os mobs/NPCs que estão sem imagem no site. | — | unknown |
| `tools/analise/render_nif.py` | render_nif.py — render "boneco montado" de um .nif do Grand Fantasia. | — | unknown |
| `tools/analise/scene_dispatch_probe.py` | scene_dispatch_probe.py — decompila os helpers de casamento de cena do DlgSceneDispatch (FUN_0053f330, FUN_005f08c0), lista callers de cada um e resolve as strings de dados referenciadas (DAT_00cf1634 etc.). | — | read |
| `tools/analise/scene_handlers_probe.py` | scene_handlers_probe.py — decompila os handlers do DlgSceneDispatch (FUN_00409680, FUN_00501e30) e o callee compartilhado da compare (FUN_004fffa0) para completar a analise do despacho de cenas de dialogo. | — | read |
| `tools/analise/varredura_761.py` | Varredura de dados/estruturas do 761. | — | read |
| `tools/analise/vasculha_eventos.py` | vasculha_eventos.py — acha os itens de EVENTO (moedas de troca de verdade). | — | unknown |

### `tools/deploy` (2)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `tools/deploy/instalar-761.sh` | instalar-761.sh — instala a cadeia de render completa do Grand Fantasia 7.6.1 numa pasta de jogo. Roda sempre que algo estourar (o launcher Electron APLICA O PERFIL DE RENDER POR CIMA e apaga d3d9.dll/gf_fog.* — ver REA… | `--so-verificar` | network |
| `tools/deploy/noite-761.sh` | deploy/noite-761.sh — monta a cadeia do proxy D3D9 na pasta do jogo (build 761) e ajusta o gf_fog.ini com os valores pedidos (noite ~30%, tint azulada). Reverte com: ./desfazer-noite-761.sh | — | network |

### `tools/ini-colunas` (8)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `tools/ini-colunas/bake.py` | Backup e mount de .ini do servidor para edicao. | — | write |
| `tools/ini-colunas/colunas_ini.py` | Inspeciona/edita colunas de .ini ISO-8859-1. | `path`, `--lang`, `--fix`, `--no-backup`, `--quiet` | write |
| `tools/ini-colunas/padroniza_registros.py` | padroniza_registros.py — completa os registros novos curtos (<93 pipes) com pipes vazios no fim da linha principal (técnica padronizar_campos, validada no boot das fantasias). Idempotente: só mexe em registros abaixo de… | — | unknown |
| `tools/ini-colunas/teste_campo92.py` | teste_campo92.py — 7817 no formato provado: '$7$<desc>' inline no campo[92], campo[93] vazio, 93 pipes. | — | unknown |
| `tools/ini-colunas/teste_campos_zerados.py` | teste_campos_zerados.py — variante do 7817 com campos 63/81/88 zerados. | — | unknown |
| `tools/ini-colunas/teste_marcador92.py` | teste_marcador92.py — gera 4 variantes do 7807 (falhante) para bissect: v1: campo[92] com marcador '$7$' prefixado v2: campo[92] vazio v3: campos 63/81/88 zerados v4: campo[93] vazio | — | write |
| `tools/ini-colunas/valida_emenda_130.py` | valida_emenda_130.py v2 — valida por REGISTRO (main + linhas $ subsequentes). | — | unknown |
| `tools/ini-colunas/verify_gamedata.py` | Valida gamedata/DB contra regras. | `--gamedir`, `--txt`, `--ext`, `--output`, `--verbose` | read |

### `tools/itens-site` (12)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `tools/itens-site/fix_gengar_assets.py` | fix_gengar_assets.py — recria os assets recoloridos do Gengar PRESERVANDO o header DDS original (o gerador anterior escreveu header malformado → "[LOST] A60700.dds" no App.cpp(1176)). | — | unknown |
| `tools/itens-site/fix_gengar_cliente.py` | Insere a linha de continuação $7$ após o item 55000 no C_ItemMall dos 2 clientes. O carregador do cliente (BaseQuery.h) exige registro >= 94 campos, igual ao servidor. | — | unknown |
| `tools/itens-site/gen_calibracao_mapas.py` | Gera calibracao de mapas. | — | write |
| `tools/itens-site/gen_icones_faltantes.py` | gen_icones_faltantes.py — gera PNGs 32px p/ ids do vendaveis.json sem imagem. | — | write |
| `tools/itens-site/gera_icones_fallback.py` | gera_icones_fallback.py — Gera os PNGs faltantes da lupa (web/imagens/itens). | — | write |
| `tools/itens-site/gerar_diario.py` | Gera o diario/HTML do site de itens. | `--aplicar` | write |
| `tools/itens-site/itemdb_enriquecer.py` | itemdb_enriquecer.py — corrige "tem ID mas não tem o item" no site. | — | unknown |
| `tools/itens-site/mapejar_icons_site.py` | Mapeia icones de itens para o site. | `fase`, `dir`, `--nomes`, `--base-json`, `--dest` | write |
| `tools/itens-site/mobs_enriquecer.py` | mobs_enriquecer.py — sobe a cobertura de NÍVEL do mobdb.json do site. | — | unknown |
| `tools/itens-site/recriar_gengar.py` | recriar_gengar.py — recria a "Pelúcia de Gengar" (item oficial 63213, cujos assets nunca vieram nos clientes 7.6.1/UltimateFULL) clonando a cadeia do pet fantasma de costas "Noite Fantasma Raposinha" (45636 → K10622 → x… | — | unknown |
| `tools/itens-site/regerar_png_itemicon.py` | Regera PNGs de itemicon. | `--apply`, `--ids`, `--owner`, `--log` | write |
| `tools/itens-site/reorg_web.py` | reorg_web.py — REORGANIZAÇÃO COMPLETA DO SITE (web/ do GrandFantasia_2) | — | unknown |

### `tools/lojas-npcs` (20)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `tools/lojas-npcs/add_fantasia.py` | Adiciona/edita fantasia de loja/NPC no DB e publica; CLI com backup. | `--cliente`, `--servidor`, `--item`, `--suit`, `--de` | write |
| `tools/lojas-npcs/bissect_mall.py` | bissect_mall.py — variante do S_ItemMall com subconjunto dos 81 novos ids. Forma: main 93 pipes (inline $7$ SANITIZADO para linha separada), CRLF, ordenado. | — | unknown |
| `tools/lojas-npcs/bissect_sitem.py` | bissect_sitem.py — gera variantes do S_Item com subconjuntos dos 37 novos ids inseridos em posicao ordenada, para bissect contra boots reais. | — | write |
| `tools/lojas-npcs/checa_referencias.py` | checa_referencias.py — testa a hipótese do usuário: itens do Mall que falham referenciam (pacote/bloco) ids que só existem no official 761 e não no nosso. | — | unknown |
| `tools/lojas-npcs/decifra_vendedores_hash.py` | decifra_vendedores_hash.py — Decifra as 138 linhas H* do catálogo de vendedores e preenche id / nome / miniatura. | — | unknown |
| `tools/lojas-npcs/estudo_mall_limites.py` | estudo_mall_limites.py — ESTUDO ESTÁTICO (nenhum boot, nenhuma escrita): sem argumento → A) headers B) perfil 53 bons × pendentes C) categorias D) cliente com argumento E → só a comparação de strings dos binários (parte… | — | unknown |
| `tools/lojas-npcs/gen_cnpc_ids.py` | gen_cnpc_ids.py — exporta os IDs de NPC válidos do c_npc.ini do CLIENTE. | — | unknown |
| `tools/lojas-npcs/gen_item_tempo.py` | gen_item_tempo.py — gera web/assets/item_tempo.json {id: [tipo, n]}. | — | write |
| `tools/lojas-npcs/gen_itemreq.py` | gen_itemreq.py — gera web/assets/itemreq.json {id: {l?, t:[linhas PT]}} Requisitos vindos do próprio jogo (C_Item/C_ItemMall 7.5.0, mapa de colunas via GFEditor ItemData.cs v16): nível, nível máx, sexo, classes (bitmask… | — | write |
| `tools/lojas-npcs/gen_mall_compat.py` | gen_mall_compat.py — gera web_live/assets/mall_compat.json. | — | write |
| `tools/lojas-npcs/gen_npc_modelos.py` | gen_npc_modelos.py — gera web/assets/npc_modelos.json | — | write |
| `tools/lojas-npcs/gen_vendaveis.py` | gen_vendaveis.py — gera web/assets/vendaveis.json | — | write |
| `tools/lojas-npcs/gen_vendedores_custom.py` | Gera vendedores/NPCs customizados a partir de receita JSON. | — | write |
| `tools/lojas-npcs/gen_vendedores_todos.py` | gen_vendedores_todos.py — catálogo COMPLETO de vendedores nativos do jogo. | — | unknown |
| `tools/lojas-npcs/inventario_100.py` | inventario_100.py — varredura EXAUSTIVA para o número definitivo do 100%. Compara TODOS os arquivos (não só uma seleção): • Cliente: 761/data/db/*.ini × UltimateFULL/data/db/*.ini (ids) 761/data/Translate/*.ini × UF/dat… | — | read |
| `tools/lojas-npcs/probe_referencias_mall.py` | probe_referencias_mall.py — ESTÁTICO. Campo [90] (e vizinhos) do S_ItemMall parece conter referência a OUTRO id do mall (ex.: 40001 termina com /1/53055/). Teste: os registros referenciados pelos 28 pendentes existem no… | — | unknown |
| `tools/lojas-npcs/rd_fantasia.py` | rd_fantasia.py — regen da tabela gf_items.rd_fantasia (pools do random RD). | — | unknown |
| `tools/lojas-npcs/rd_publicar.py` | Publica arquivos no servidor remoto (rede). | — | network |
| `tools/lojas-npcs/rd_tabela28.py` | rd_tabela28.py — monta a tabela clássica de 28 dias do RD a partir do POOL (mesmo algoritmo do rd.php: pool_slice do ciclo atual, jackpot no último dia), valida contra o S_Item, grava na cópia do painel, publica no CLIE… | — | unknown |
| `tools/lojas-npcs/regen_vendaveis_v2.py` | regen_vendaveis_v2.py — regenera web/assets/vendaveis.json com a taxonomia REAL do jogo (col10/classe do S_Item + modelo F2 + nome PT do cliente). | — | unknown |

### `tools/makai` (22)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `tools/makai/build.sh` | Compila a DLL Makai. | `--enable-stdcall-fixup` | build |
| `tools/makai/include/hashmap.h` | hashmap.h — Hash map FNV-1a (port do Violet.dll) ifndef HASHMAP_H define HASHMAP_H | — | unknown |
| `tools/makai/include/hook_install.h` | hook_install.h — Instalador de hooks JMP patch (port do Violet.dll) ifndef HOOK_INSTALL_H define HOOK_INSTALL_H | — | write |
| `tools/makai/include/ini_parser.h` | ini_parser.h — Parser de INI pipe-delimited (port do Violet.dll) ifndef INI_PARSER_H define INI_PARSER_H | — | unknown |
| `tools/makai/include/log.h` | log.h — Sistema de log da makai.dll ifndef LOG_H define LOG_H | — | unknown |
| `tools/makai/include/makai.h` | makai.h — Header principal da Makai.dll (port do Violet) ifndef MAKAI_H define MAKAI_H | — | unknown |
| `tools/makai/include/text_hooks.h` | text_hooks.h — Hooks de interceptação de texto (port do Violet.dll) ifndef TEXT_HOOKS_H define TEXT_HOOKS_H | — | unknown |
| `tools/makai/include/translation_loader.h` | translation_loader.h — Carregador de arquivos T_*.ini (port do Violet.dll) ifndef TRANSLATION_LOADER_H define TRANSLATION_LOADER_H | — | unknown |
| `tools/makai/include/ui_hooks.h` | ui_hooks.h — Hooks de tradução para UI ifndef UI_HOOKS_H define UI_HOOKS_H | — | unknown |
| `tools/makai/include/violet_hooks.h` | violet_hooks.h — Hooks de display (DrawTextA, SetWindowTextA) ifndef VIOLET_HOOKS_H define VIOLET_HOOKS_H | — | unknown |
| `tools/makai/include/violet_patches.h` | violet_patches.h — Patches diretos de memória (port do Violet.dll) ifndef VIOLET_PATCHES_H define VIOLET_PATCHES_H | — | unknown |
| `tools/makai/makai.def` | makai.def | — | unknown |
| `tools/makai/src/hashmap.c` | hashmap.c — Hash map FNV-1a (port do Violet.dll) Baseado em: FUN_10008990 (FNV-1a hash) FUN_100085c0 (hash map lookup) FUN_100110a0 (hash map insert) FUN_10059880 (hash map insert wrapper) FUN_10061760 (hash rehash) / i… | — | read |
| `tools/makai/src/hook_install.c` | hook_install.c — Instalador de hooks JMP patch (port do Violet.dll) Baseado em FUN_100d9660 (JMP patcher): VirtualProtect(addr, 5, PAGE_EXECUTE_READWRITE, &old) *addr = 0xE9 *(addr+1) = target - addr - 5 VirtualProtect(… | — | write |
| `tools/makai/src/ini_parser.c` | ini_parser.c — Parser de INI pipe-delimited (port do Violet.dll) Baseado em FUN_10062950 (parser de conteúdo INI) Formato: chave/valor// (uma entrada por linha) Separador: '/' para chave/valor, '\n' para fim de linha CO… | — | unknown |
| `tools/makai/src/log.c` | log.c — Sistema de log da makai.dll include "makai.h" include "log.h" | — | unknown |
| `tools/makai/src/makai_dll.c` | makai_dll.c — DllMain principal da Makai.dll (port do Violet.dll) Arquitetura (como o Violet): 1. DLL_PROCESS_ATTACH → instala hooks + carrega traduções 2. Hooks redirecionam funções do EXE para handlers da DLL 3. Tradu… | — | unknown |
| `tools/makai/src/text_hooks.c` | text_hooks.c — Hook CString::assign (RVA 0x97B0 no EXE 6,1,80,80; 0x9650 no 750/GF) com log ponte ARQUITETURA (aprendida com Violet.dll): O jogo GrandFantasia usa CString::assign (0x4097B0 neste build) como funnel point… | — | build |
| `tools/makai/src/translation_loader.c` | translation_loader.c — Carregador de traduções (formato Violet.dll) Formato do lookup.ini: chinês_big5/PT_latim1// O ini_load pega key (chinês) e value (PT) separados por / Resultado: hashmap chinês Big5 → PT Latin-1 /… | — | read |
| `tools/makai/src/ui_hooks.c` | ui_hooks.c — Hooks de tradução para UI NOTA: DrawTextA/SetWindowTextA hooks REMOVIDOS - causavam tela preta. A tradução de UI é feita pelo hook CString::assign (text_hooks.c) que já está funcionando corretamente. Este a… | — | write |
| `tools/makai/src/violet_hooks.c` | violet_hooks.c — Hooks baseados na análise do Violet.dll ESTRATÉGIA: O jogo já tem um sistema de tradução nativo que: 1. Carrega T_*.ini em hashmap (FUN_1005b530) 2. Usa lookup por Big5 char (FUN_100084a0) ou int ID (FU… | — | read |
| `tools/makai/src/violet_patches.c` | violet_patches.c — Patches diretos de memória (port do Violet.dll) Baseado em FUN_100d7db0, FUN_100d7d10, FUN_100d7d60 Replica os patches do Violet para: - Scene Event UI strings (FUN_100dfbc0) - Título da janela (FUN_1… | — | unknown |

### `tools/patch-binario` (23)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `tools/patch-binario/apply_region_unlock.py` | apply_region_unlock.py — doc 160 — remove travas de região (Locate) dos binários. Uso: python3 apply_region_unlock.py [--apply] sem --apply: só verifica (dry-run, lê e confere bytes originais). com --apply: .bak por arq… | — | write |
| `tools/patch-binario/collection_loader_probe.py` | collection_loader_probe.py — decompila a funcao que carrega o C_Collection.ini no exe 7.5.0 (referencia 0x00bc1c65 -> ".\data\db\C_Collection.ini" @0x00d28ee8) e o parser generico TLoader_Branch_750, resumindo strings,… | — | write |
| `tools/patch-binario/decomp750.py` | decompila VAs arbitrarios do projeto exe750. Uso: ... decomp750.py 0x00bc1a50 0x00bc1d20 | — | write |
| `tools/patch-binario/decomp_at.py` | Decompila funções NÃO definidas no Ghidra: cria a função no VA e decompila. | — | write |
| `tools/patch-binario/disasm_check.py` | disasm_check.py — desassembla o trecho que usa a string 'check Columns' no ZoneServer para revelar a regra real do loader. | — | write |
| `tools/patch-binario/disasm_check2.py` | disasm_check2.py — procura o imediato 0x0000d519/0x00ddd519 no .text e desassembla janelas ao redor de cada hit. | — | write |
| `tools/patch-binario/disasm_check3.py` | disasm_check3.py — busca o ponteiro 0x00ddd519 no binário INTEIRO; para cada hit dentro do primeiro LOAD (mapeado em 0x400000), desassembla a janela. | — | write |
| `tools/patch-binario/disasm_item.py` | disasm_item.py — localiza as funções que carregam S_Item/S_ItemMall e desassembla a checagem que dispara 'check Columns is fail'. | — | write |
| `tools/patch-binario/dump_regs.py` | dump_regs.py — dump de registros especificos com seus continuadores. | — | write |
| `tools/patch-binario/gf761_tool.py` | Ferramenta principal do EXE 761: sites, remount/unremount, caves/hooks, build, verify, decompile e rename. | `cmd`, `name`, `--exe`, `--version`, `--in` | write |
| `tools/patch-binario/gf_dbload_hooks.py` | Hooks de carregamento de DB (dbload) no cliente/servidor. | — | write |
| `tools/patch-binario/gf_hooks.py` | Gerencia hooks/code caves e artefatos do EXE. | — | write |
| `tools/patch-binario/gf_patch_engine.py` | Motor de patch do EXE: le recipe, aplica bytes e valida o resultado. | — | write |
| `tools/patch-binario/gf_rename.py` | Renomeia funcoes/enderecos no Ghidra e exporta o mapa de nomes. | `cmd`, `--full`, `--no-save`, `--no-strings`, `--outdir` | write |
| `tools/patch-binario/gf_rename_sites.py` | Renomeia patch sites e mantem o mapa de VAs. | — | write |
| `tools/patch-binario/region_gate_probe.py` | region_gate_probe.py — mapa region-gated do GrandFantasia.exe (761). | — | write |
| `tools/patch-binario/zonepatch/buyitems.asm` | buyitems.asm | — | write |
| `tools/patch-binario/zonepatch/buyitems2.asm` | buyitems2.asm | — | write |
| `tools/patch-binario/zonepatch/buyitems3.asm` | buyitems3.asm | — | write |
| `tools/patch-binario/zonepatch/deser.asm` | deser.asm | — | write |
| `tools/patch-binario/zonepatch/hook_troca4.c` | hook_troca4.c — lado 1 do ZoneServerPatch: tabela lateral de trocas. Compila SEM libc++ e SEM depender do binário: gcc -Os -Wall -c hook_troca4.c -o hook_troca4.o Ideia: em vez de remar o CInTextStream do zone (ABI C++… | — | write |
| `tools/patch-binario/zonepatch/itemex_deser.asm` | itemex_deser.asm | — | write |
| `tools/patch-binario/zonepatch/openui.asm` | openui.asm | — | write |

### `tools/terreno` (6)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `tools/terreno/camera_console.py` | Console de camera para mapas. | `--porta` | read |
| `tools/terreno/editor_api.py` | API/editor de terreno. | `--porta` | write |
| `tools/terreno/gf_fsm.py` | Editor/CLI de FSM de mapas. | `fsm`, `x`, `y`, `saida`, `--cena` | write |
| `tools/terreno/gf_login_check.py` | gf_login_check.py — teste ESTATICO da tela de login e das telas de personagem. | `cliente`, `--backup`, `--cena`, `--refs` | unknown |
| `tools/terreno/gf_nif.py` | Inspeciona/converte NIF (modelos) do cliente. | `nif`, `fsm`, `fsm_velho`, `fsm_novo`, `saida` | write |
| `tools/terreno/gf_sweep.py` | Varre e relata funcoes, hooks e estruturas. | `fsm`, `--top`, `--saida` | read |

### `tools/traducao` (17)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `tools/traducao/delta_premerge.py` | delta_premerge.py — compara distribuição de colunas por registro entre o backup pré-merge (que bootava) e o arquivo atual. O delta revela o que dispara o 'check Columns is fail'. | — | write |
| `tools/traducao/feature_dblog2_750.py` | feature_dblog2_750.py — gf_dblog v2 na 750v: log do .ini de cada Load*DB. | — | unknown |
| `tools/traducao/feature_dblog_750.py` | feature_dblog_750.py — hook gf_dblog na 750v: log do carregamento dos DBs. | — | write |
| `tools/traducao/feature_locale_log.py` | feature_locale_log.py — PRIMEIRA FEATURE REAL do pipeline de hooks. | — | unknown |
| `tools/traducao/finaliza_index.py` | finaliza_index.py — reconstrói index.php (UTF-8) com menu data-driven do organizacao.json. | — | unknown |
| `tools/traducao/gerar_lookup_do_miss.py` | gerar_lookup_do_miss.py (v3) — gera chaves Big5→PT ausentes no lookup.ini. Chaves: SOMENTE as strings que o hook registrou no makai-miss.log (exatas, nada inventado). Valores: da posição correspondente: Passa A: campo i… | — | write |
| `tools/traducao/light_batch_decomp.py` | Decompila em lote as funções da região do gerenciador de light.ini (750). | — | unknown |
| `tools/traducao/light_batch_decomp2.py` | Decompila as funções que consomem o singleton do gerenciador de light.ini. | — | unknown |
| `tools/traducao/light_tool.py` | Editor de luz/iluminacao de mapas 750/761. | `path`, `out_json`, `in_json`, `out_ini`, `out_bin` | write |
| `tools/traducao/locale_region_table.py` | locale_region_table.py — extrai a tabela regiao->(codepage,charset,bit) de InitGameLocales @0x005f0980 direto do exe (capstone, sem Ghidra). | — | unknown |
| `tools/traducao/merge_collection_v3.py` | merge_collection_v3.py — reinsere as 12 coleções na FORMA EXATA dos vizinhos que bootaram às 17:44: main (7 pipes) + linhas de continuação '$N$...' copiadas VERBATIM do oficial. Ordem indiferente (pre não-ordenado booto… | — | unknown |
| `tools/traducao/merge_final_130.py` | merge_final_130.py — merge final dos 130 registros com SANITIZACAO: linhas do oficial com continuacao INLINE ($N$ dentro da linha) são convertidas para a forma nativa nossa (main 93 pipes + linha $N$ separada). | — | write |
| `tools/traducao/merge_sorted_130.py` | merge_sorted_130.py — re-merge com insercao em posicao ordenada por id. | — | write |
| `tools/traducao/merge_sorted_collection.py` | merge_sorted_collection.py — re-insere as 12 coleções em posição ordenada por id, a partir do backup 193201 (que bootou às 17:44), forma nativa local (main 7 pipes) preservada; total por registro = 9 colunas como os viz… | — | unknown |
| `tools/traducao/montar_db_pt_761.py` | Monta o DB PT-BR do 761. | — | write |
| `tools/traducao/port_mall_6.py` | port_mall_6.py — porta 6 itens do mall (servidor) para o cliente 7.5.0. 52555 WF8601 / 54918 K11827 / 54919 K11828 / 54920 K20905 / 54921 K20906 / 55000 K11701 Fontes: S_ItemMall (container), C/T 7.6.1 (Gengar + linhas… | — | unknown |
| `tools/traducao/preencher_src_itens.py` | Preenche o campo src de itens no DB. | `--apply`, `--owner`, `--log` | write |

### `tools/validador-makai` (3)

| ID | O que faz | Args | Risco |
|---|---|---|---|
| `tools/validador-makai/DumpSymbols.java` | DumpSymbols.java — Exporta "RVA nome" de todas as funções do programa. Serve para a trace_audit resolver o endereço de retorno do chamador no nome da função. Sem isso o relatório sai em endereço cru. Uso: REPORT_SYM=/tm… | — | unknown |
| `tools/validador-makai/ValidateHooks.java` | ValidateHooks.java — Validador dos hooks da makai.dll contra o EXE real. Existe porque três crashes vieram de coisas que o objdump não denuncia: convenção de chamada errada, trampolim que recomeçava no MEIO de uma instr… | — | unknown |
| `tools/validador-makai/run.sh` | Valida hooks do EXE via Ghidra headless. | — | read |

## Documentacao

| Documento |
|---|
| `docs/00-INDICE.md` |
| `tools/README.md` |
| `tools/QUICKSTART.md` |
| `tools/MANUAL.md` |
| `tools/ANALYSIS.md` |
| `tools/RECOMPILATION.md` |
| `docs/05-traducao/167-lookup-runtime-ptbr-metodo.md` |
| `docs/05-traducao/178-como-continuar-traducao-pt.md` |
| `docs/06-patches-ferramentas/101-ferramentas-criadas.md` |
| `docs/06-patches-ferramentas/128-guia-editar-lojas-npcs-spawns.md` |
| `docs/03-servidor/85-TicketServer-Python.md` |
| `docs/04-cliente/106-extrair-pkg-cliente.md` |
| `docs/06-patches-ferramentas/165-editor-saphael-terrenos-20260928.md` |
| `docs/06-patches-ferramentas/69-mapeamento-tres-alquimias-fase1-20260822.md` |
| `docs/06-patches-ferramentas/112-site-mobs-nivel-e-vendedores-personalizados.md` |
| `docs/01-fundamentos/00-regra-encoding-iso-8859-1.md` |

Os documentos existem em `GF_DOCS` e tambem na copia versionada
`.makaicode/grandfantasia/docs`.

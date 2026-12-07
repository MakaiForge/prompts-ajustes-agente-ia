# Segurança e regras — toolkit GrandFantasia

## 1. Encoding

- `.ini`, DB e `lookup_pt.ini` do GF são **ISO-8859-1/CP1252**, não UTF-8.
- Use `colunas_ini.py`, `light_tool.py`, `preencher_src_itens.py`,
  `montar_db_pt_761.py`, `tradutor_iso8859.py`; não use `sed`, `perl -i` ou
  editor que salve UTF-8 no arquivo real.
- O doc `docs/01-fundamentos/00-regra-encoding-iso-8859-1.md` é a regra
  global; `99-edicao-encoding-iso8859.md` mostra a prática.
- Textos do cliente/servidor podem ter CP950/Big5; ferramentas específicas
  (`converte_db.py`, `corrige_acentos_hkscs.py`) tratam isso. Não “conserte”
  acento com replace manual.

## 2. Original, backup e alvo

- O original nunca é o alvo. Trabalhe em `_build/build`, cópia ou pasta de
  teste.
- Backup antes de qualquer `write`: `bake.py`, `--backup`, ou cópia para
  `_backups/` com data.
- `--no-backup` só com autorização explícita e motivo.
- Não rode `git checkout`/`git clean` em `Server_Dokers`; os dados não são
  versionados como o fork.
- Uma alteração por vez; guarde o diff e o comando exato.

## 3. Versões 750/750v/761

- Não misture builds. O `gf761_tool.py` recusa por md5; não force.
- `remount`, `unmount`, `unhook` e `install` têm ordem e pré-condições; leia
  `tools/MANUAL.md` e a skill `gf-761-toolkit`.
- Confira `--version`, md5 e o EXE de origem antes de aplicar.
- `unhook` no EXE errado pode inutilizar o cliente; sempre tenha o `.bak-orig`.

## 4. Servidor e rede

- `rd_publicar.py` e `deploy/*.sh` publicam no servidor (`network`); o
  dispatcher exige `--allow-write`.
- Confirme host, usuário, pasta, arquivos, serviço e rollback antes.
- Não publique direto no produção sem teste local; prefira o servidor de
  teste (`docs/01-fundamentos/00-ambiente-teste.md`).
- O `run-ci.sh` e o `gf761_tool verify-all` são as validações preferidas.

## 5. GUI e headless

- `editor_ini_gf.py`, `tradutor_iso8859.py --gui`, `editor_api.py` e
  `camera_console.py` precisam de display (ou variante CLI).
- Em SSH/headless, use as opções de linha de comando; não presuma que a GUI
  abriu.
- O `dispatcher` avisa quando a entrada é GUI, mas não bloqueia; a decisão é
  sua.

## 6. Dados pesados

- O toolkit instalado tem ~5,3 GB (tools+docs): Ghidra 12.1.2 (~0,9 GB),
  `traducao` (0,5 GB), `patch-binario` (0,2 GB), CPython 3.14 + venv (0,1 GB),
  `docs` (3,5 GB). `_build`, `_backups`, `_work` e `.wine-test` ficam fora do
  bundle.
- O app extrai o bundle no primeiro uso; a cópia do fork tem só scripts/docs
  (~45 MB), para consulta/diff e regeneração. Não edite o diretório instalado;
  regenere o bundle no build.
- Se a extração não terminou, `run`/`doc` falham; `env` mostra
  `instalado_existe`, `full_manifest_existe` e o log em
  `~/.config/makaicode/logs/gf-setup.log`.

## 7. Ferramentas desconhecidas

- O manifesto classifica 884 entradas; ferramentas `unknown` não têm risco
  confirmado. Leia `--help`, o começo do script e o doc antes.
- `runnable: false` significa que o dispatcher não executa (C/Java/header);
  use o build/Ghidra indicado.
- Se o `--help` não existir, leia o `if __name__`/`main` e os argumentos.

## 8. Nunca

- `rm -rf` em `GF_TOOLS`, `_backups`, `_build` ou no DB do servidor.
- Editar `lookup_pt.ini` à mão com UTF-8.
- Rodar `--allow-write` sem backup, sem ler o doc e sem confirmar o alvo.
- Publicar (`rd_publicar`/deploy) sem rollback.
- Misturar 750/761 ou forçar `remount`.
- Copiar `_ghidra`/`patch-venv`/backups para o fork.
- Expor tokens/chaves de SSH ou do servidor em log/commit.

## 9. Sempre

- `show`, `--help`, `doc` e `env` antes.
- `--dry-run`/read-only quando existir.
- Backup e validação.
- Relatório final: alvo, versão, backup, comando, saída e rollback.
- Se algo falhar, pare e mostre a saída; não “tente de novo” alterando o alvo.

## 10. Referências

- `docs/01-fundamentos/00-regra-encoding-iso-8859-1.md`
- `docs/01-fundamentos/00-ambiente-teste.md`
- `docs/01-fundamentos/01-regras-de-trabalho.md`
- `docs/06-patches-ferramentas/128-guia-editar-lojas-npcs-spawns.md`
- `docs/05-traducao/178-como-continuar-traducao-pt.md`
- `tools/README.md`, `tools/MANUAL.md`, `tools/QUICKSTART.md`
- skill `gf-761-toolkit`

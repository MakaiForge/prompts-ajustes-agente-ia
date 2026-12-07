# Documentacao GrandFantasia

- Fonte: `$GF_DOCS` (runtime instalado; ver `~/.config/makaicode/gf-tools.json`)
- Copia versionada: `.makaicode/grandfantasia/docs`
- Documentos indexados: **16**

## Entradas principais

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

## Como ler

```bash
python3 ~/.config/makaicode/skills/gf-server-toolkit/scripts/gf-tools.py doc --list
python3 ~/.config/makaicode/skills/gf-server-toolkit/scripts/gf-tools.py doc docs/05-traducao/178-como-continuar-traducao-pt.md
python3 ~/.config/makaicode/skills/gf-server-toolkit/scripts/gf-tools.py doc --grep "lookup_pt"
```

O indice completo do projeto e `docs/00-INDICE.md`; o runtime le o `docs/`
instalado em `~/.local/share/makaicode/grandfantasia/docs`; a copia versionada
tem os mesmos arquivos em `.makaicode/grandfantasia/docs`.

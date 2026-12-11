# Packs / releases

Modelo: cada componente grande (MCP/tool/runtime) é publicado como asset de Release do GitHub, por OS/arch quando necessário.

- Manifesto aponta para URL + sha256 + size.
- `makai update-center download/apply --confirm` baixa/verifica/aplica.
- Sem token embutido. Repo público = download direto. Repo/asset privado = `gh auth` local.

## Nome sugerido de asset
- `mcp-<nome>-<os>-<arch>-vX.Y.Z.zip`
- `tool-<nome>-<os>-<arch>-vX.Y.Z.zip`
- `prompts-pack-vX.Y.Z.zip` (ou zipball pinado)

## Fluxo
1. Gerar zip/artefato.
2. Calcular sha256/size.
3. Publicar Release/tag.
4. Atualizar manifesto (URL pinada + sha256 + size).
5. Cliente verifica manifesto e baixa só o necessário.

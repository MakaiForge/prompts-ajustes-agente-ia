# Fluxo de atualização (AGENTS/Knowledge/GitHub)

## Regra
Sem segredo em arquivo/repo/log. Auth do GitHub fica no `gh` local (já configurado). Não pedir token em chat.

## Antes de mudar knowledge/agent local
```bash
TS=$(date +%Y%m%d-%H%M%S)
mkdir -p /tmp/makai/backups
zip -r "/tmp/makai/backups/knowledge-$TS.zip" ~/.config/makai/knowledge ~/.config/makai/AGENTS.md
```

## Teste mínimo
```bash
rg -n "GitHub repo / remote / auth / push" ~/.config/makai/knowledge/selector.md
sed -n '1,40p' ~/.config/makai/knowledge/research/github-ops.md
which git gh ssh && gh auth status
```
Se falhar: restaurar zip e corrigir antes de subir.

## Se passou
```bash
rm -f "/tmp/makai/backups/knowledge-$TS.zip"   # só após validar
```

## Documentar e subir (seletivo)
- Registrar bug/causa/evidência em `docs/development/` ou `docs/releases/`.
- Atualizar `knowledge/selector.md`/INDEX quando adicionar doc.
- Commitar só arquivos relevantes (código/docs/manifests/scripts). Nunca dist/binários grandes/segredos.
- Push só com pedido explícito do usuário.

## O que sobe no Git
- Fork: código bootstrap/update/UI/agent-lab, docs, manifests, scripts.
- Repo `prompts-ajustes-agente-ia`: prompts, knowledge packs, manifests, notas.
- Não sobe: token, senha, `dist/`, caches, assets gerados grandes.

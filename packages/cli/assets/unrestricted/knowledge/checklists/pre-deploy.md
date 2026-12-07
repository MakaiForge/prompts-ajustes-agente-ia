# Checklist: Pré-Deploy

## Objetivo
Antes de subir para produção (ou para o usuário final). A última barreira.

## Backup
- [ ] Backup do estado atual (banco, config, dados de usuário)
- [ ] Rollback plan documentado: "se quebrar, faça X"
- [ ] Versão anterior do binário preservada

## Health Check
- [ ] App inicia sem crash?
- [ ] Logs sem erros no startup?
- [ ] Features críticas funcionam? (login, wallpaper, playlists)
- [ ] Consumo de memória estável? (sem vazamento pós-início)

## Monitoramento
- [ ] Logs estão sendo capturados? (file, journald, console)
- [ ] Métricas de erro (panic, crash, IPC timeout) visíveis?
- [ ] Alguém vai ser notificado se cair?

## Usuário
- [ ] Atualização é transparente? (auto-update ou manual?)
- [ ] Dados do usuário preservados na atualização?
- [ ] Breaking changes comunicados com antecedência?

## Ideias reutilizáveis para MakaiCode
- Deploy do motor: manter versão anterior em `/usr/local/lib/makaicode/` como fallback
- Deploy da UI: Electron auto-update com `electron-updater`

## O que NÃO se aplica
- Projetos locais (só seu PC) não precisam de health check externo
- Se é primeira versão, não tem rollback plan — mas tenha backup

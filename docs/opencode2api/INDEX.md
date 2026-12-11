# opencode2api (2API) - engenharia completa

O "2API" é a peça que transforma o **free tier do OpenCode** em uma API **OpenAI/Anthropic-compatible**
local, para o Makai (ou Cursor, 9Router, LiteLLM, Continue...) usar. Nesta máquina ele roda em
`127.0.0.1:8080` (webui em `:8081`) e conversa com o mesmo upstream do OpenCode: `opencode.ai/inference`.

> Resumo de uma frase: o 2API se passa por um **cliente oficial do OpenCode** (mesma identidade de
> wire, mesmo TLS, mesmas ferramentas) e reexpoe os modelos **grátis** como uma API comum, distribuindo
> a saída por um **pool de IPs** porque o limite do free tier é **por IP**, não por conta.

## Índice por subcategoria
1. [Visão geral e componentes](01-visao-geral.md) - o que é, peças, portas, arquivos.
2. [Como funciona o free tier](02-free-tier.md) - limite por IP, modelos grátis, o gate do upstream.
3. [Identidade e TLS](03-identidade-e-tls.md) - por que tem que parecer o CLI oficial (Bun/BoringSSL).
4. [Self-healing](04-self-healing.md) - 403/426/404, re-mint de sessão, cooldown por IP.
5. [Egress: pool, proxy, relay](05-egress.md) - rotação de IP, health, estratégias, túneis.
6. [Protocolos suportados](06-protocolos.md) - OpenAI chat/responses, Anthropic messages, streaming, tools.
7. [Configuração](07-configuracao.md) - variáveis de ambiente e proxy.json.
8. [Operação e diagnóstico](08-operacao.md) - health, verify, drill, testes, troubleshooting.
9. [2API nesta máquina](09-nesta-maquina.md) - estado real verificado em 2026-12-07.
10. [Projetos alternativos](10-projetos-alternativos.md) - os clones e qual faz o mesmo.
11. [jasonxu114514/opencode2api](11-jasonxu-opencode2api.md) - o 2API em Go, saúde do repo, backups e comparação.
12. [Aba 2API no app, WARP sob carga](12-app-e-warp.md) - aba nativa de acesso no Settings, binário real vs árvore, pool/rotação WARP, teste de carga de 5 chats e multi-agente.
13. [Integração Makai ↔ 2API (bootstrap/setup)](13-makai-bootstrap-2api.md) - falhas reais de primeiro boot e correções no fork.
14. [Backups do 2API](backups/INDEX.md) - snapshot do serviço em uso (2026-12-11), conteúdo, verificação e [restauração](backups/RESTORE.md).
15. [Integrações nativas: admin API, presença e limites Claude](14-integracoes-nativas.md) - cliente admin, `makai 2api admin`, IPC/UI sem segredos, relógio de ociosidade e porte do #69369.
16. [Prompt de testes pós-build](15-prompt-testes-build.md) - roteiro de verificação real (9090/9091) para o operador após o build.

## Regra de manutenção
Este é um alvo móvel (upstream muda o gate). Revisar a cada release do OpenCode/bridge e quando
um `403` aparecer. Ver `08-operacao.md` para o fluxo de diagnóstico.

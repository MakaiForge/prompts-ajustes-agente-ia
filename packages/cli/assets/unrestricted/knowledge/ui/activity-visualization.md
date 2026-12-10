# Visualização de Atividade

## Princípio
Mostrar apenas estados reais do runtime/UI.

## Fontes reais
- Streaming/resposta: estado de mensagem/sessão.
- Ferramentas: tool calls/parts com status pending/running/success/error.
- Bootstrap: `bootstrap-progress.json` (scan/install/verify/percent).
- OpenCode2API: `/v1/models` e estado do processo.

## Não fazer
- Não inventar "pensamento interno" do modelo.
- Não mostrar porcentagem falsa sem fonte.
- Não criar botões decorativos sem ação real.

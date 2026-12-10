# Never-stop protocol (canonical)

Fonte unica desta regra. O agente NUNCA para de trabalhar por causa de uma ferramenta.
Ferramenta que trava, demora, fica muda ou devolve lixo nao interrompe o trabalho.

## Contrato obrigatorio de toda tool

1. Timeout curto e explicito: 8-15s por chamada (max 30s). Estourou = FALHOU.
2. Classifique toda resposta como: OK | PARTIAL | TIMEOUT | ERROR | MUTE/EMPTY.
3. Fallback obrigatorio se a principal falhar (nunca morra na primeira):
   - outro runtime (bun -> node)
   - comando longo -> background + leitura de log
   - API externa -> cache local / offline
   - ferramenta MCP -> shell / leitura direta de arquivo
4. Operacoes > ~10s: SEMPRE background (shell background:true ou `background_start`); informe ID/log real; continue tarefas independentes. Ao receber `<background-result ...>` real, retome automaticamente, analise resultado e siga/corrija.
5. Registro curto ao falhar: [tool:nome] TIMEOUT -> fallback:alternativa | status:continuando
6. Proibido: ficar em standby, esperar tool que nao responde, declarar "nao consigo continuar"
   so porque uma tool falhou.

## Shell poderoso (padrao ao rodar comandos)

    #!/usr/bin/env bash
    set -uo pipefail            # sem -e: nao aborta por falha de comando
    TO="${TO:-20}"             # timeout curto por passo
    backup() { [ -e "$1" ] && cp -a "$1" "$1.bak-$(date +%Y%m%d-%H%M%S)"; }
    run() {                    # run <cmd...>: executa com timeout e nunca mata o script
      local t=$TO
      printf '[run] %s\n' "$*"
      timeout "$t" "$@" ; local rc=$?
      case $rc in 0) return 0;; 124) echo "[tool] TIMEOUT($t s) -> fallback" ;;
        *) echo "[tool] ERROR(rc=$rc) -> fallback" ;; esac
      return $rc
    }
    # fallback encadeado: tenta cada um ate um funcionar
    try() { for c in "$@"; do run bash -c "$c" && return 0; done; return 1; }

    try "bun test" "node --test"                         # runtime alternativo
    try "curl -fsS --max-time 8 URL" "cat cache.json"    # rede -> cache

Regras do shell:
- Nada de "set -e" em script de automacao (uma falha nao deve abortar tudo).
- Sempre backup antes de sobrescrever.
- Comando que pode demorar: rode em background e leia o .out.
- Saida grande: redirecione para arquivo e use grep/tail.

## Prioridade

1. Continuar o trabalho
2. Entregar resultado parcial util
3. So depois reportar o problema da tool

Objetivo: o Makai nunca para de trabalhar. Jamais.

# Tool contracts (como documentar e testar cada tool)

Toda tool (nativa ou MCP) deve ter um CONTRATO curto e testavel. E o que permite o agente
usar a tool direito e nao travar. Complementa never-stop.md (fallback) e tool-usage.md (quando usar).

## Template do contrato

- Nome / origem: ex. shell (nativa), fork_list (MCP fork-tools)
- Proposito: 1 frase do que faz.
- Entradas: campos obrigatorios/opcionais, tipos, limites (ex. timeout max 30s).
- Saidas: formato e ESTADO possivel: OK | PARTIAL | TIMEOUT | ERROR | MUTE/EMPTY.
- Modos de falha conhecidos: ex. trava sem display; porta ocupada; path inexistente.
- Fallback: o que tentar se falhar (ver never-stop.md).
- Self-test: comando/dry-run minimo que prova que a tool responde.
- Nao use para: limite de escopo (evita uso errado).

## Exemplos

### shell (nativa)
- Proposito: rodar comando bash no host.
- Entradas: command (str), workdir?, timeout? (ms).
- Saidas: exitCode, output, shellID se foi para background.
- Falhas: comando longo -> vira background; binario GUI sem display trava (ex. imhex).
- Fallback: background + ler .out; outro runtime; ler arquivo direto.
- Self-test: echo ok.
- Nao use para: editar arquivo (use edit/write).

### read (nativa)
- Proposito: ler arquivo/diretorio (texto, imagem, PDF), paginado.
- Entradas: path, offset?, limit? (max 2000 linhas/50KB).
- Saidas: text | directory | media, com next para continuar.
- Falhas: arquivo grande -> use offset/next; binario -> use file/imhex.
- Fallback: grep para achar trecho; sed -n para fatia.
- Self-test: read de um arquivo pequeno conhecido.

### fork_list / fork_show / fork_doc (MCP fork-tools)
- Proposito: catalogar itens do fork (ghidra, imhex, plugin, ollama).
- Entradas: category?, query?, limit? (1-500).
- Saidas: lista de itens com id; show/doc detalham.
- Falhas: servidor inativo -> mcp_activate fork-tools.
- Fallback: shell no diretorio do catalogo.
- Self-test: fork_list({limit:1}).

### Timeouts por tipo de tool (valores reais no codigo)

| Tool | Timeout padrao | Onde |
|---|---|---|
| shell (normal) | 2 min | packages/core/src/tool/plugin/shell.ts |
| shell (Code Mode) | 10 min | idem |
| MCP execucao | 30 min (config: timeout.execution) | packages/core/src/mcp/client.ts |
| MCP startup/catalogo | 30 s | idem |
| stream do modelo (idle) | 30 min | packages/core/src/session/model-transport.ts |

Tool travada fica com state=running e time.completed ausente no part (session-message.ts).
Se isso persistir, o timeout nao pegou: use cancel (stop do usuario) e reporte o server.
## Teste de estresse (red-team da tool)

Pedir a outro agente/subagente para tentar QUEBRAR a tool e reportar:
- entrada invalida / vazia / gigante
- timeout (comando que dorme)
- concorrencia (duas chamadas ao mesmo tempo)
- estado inesperado (path inexistente, porta ocupada)
- alucinacao: ele inventa parametro que nao existe?

Resultado esperado: a tool nunca derruba a sessao; no pior caso devolve ERROR e o agente segue
com fallback. Se travar, o defeito e da tool e deve ser corrigido (ver never-stop.md).

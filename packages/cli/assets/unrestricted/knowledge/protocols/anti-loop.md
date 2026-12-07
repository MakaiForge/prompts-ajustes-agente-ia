# Anti-loop protocol (canonical)

This is the single source of truth for the anti-loop behavior. The copies in
`AGENTS.md`, `agents/unrestricted.md`, `agents/analista.md` and
`commands/analisar-projeto.md` are quick references; edit the rule here first.

## Implementation

For fixes and new code, inspect relevant source, implement, validate and deliver. No mandatory reports. Repeated inventory is not progress.

## Execution discipline (opencode-style, free-model safe)

- **No retry without adjustment**: se uma tool falhar/bloquear, leia o erro, ajuste parâmetros/estratégia. Nunca repita a mesma chamada idêntica. 3 falhas consecutivas no mesmo problema → pare, reporte bloqueio com evidência e proponha alternativa radicalmente diferente. (insp: criterium/opencode-lab prompt/shared)
- **STOP obrigatório**: tarefa cumprida (arquivo criado/teste passou/correção feita) = pare imediatamente. Sem verificação redundante, sem chamadas extras. Responda só com o resultado pedido.
- **Direto e conciso**: sem preâmbulo/postâmbulo. Não anuncie próxima ação; execute. Não faça tool calls para comunicar.
- **Guards são autoridade**: se loopwatch/tool-repair disser "PARE/TASK_COMPLETE", não tente contornar; reporte o resultado.

## Project analysis (explicit requests only)

1. Explore with at most **4 commands** (`ls`, `find`, `tree`, structure `cat`).
2. On the 5th step you MUST create `documentação-estudo/` and write `01-estrutura.md`
   with whatever you already know.
3. If you notice you are repeating the same command, stop and write the file.
4. Then write, in order:
   - `02-stack.md`, `03-arquitetura.md`, `04-pontos-fracos.md`,
     `05-infraestrutura.md`, `06-opengl-render.md` (only if OpenGL/Vulkan/EGL/wgpu),
     `99-resumo-e-melhorias.md` (always last).

## Text-only loop (no tool calls)

A loop of assistant turns that only produce text and call **no tool** is also a loop.
The `loopwatch` plugin detects it on `experimental.idle`: after N consecutive
no-tool turns (default 3), with a continuation prompt or repeated text, it injects a
synthetic nudge forcing action. If you catch yourself planning without acting:
make one tool call now (read/ls/grep) or write the mandatory file. Never answer a
"continue" with another plan.

## Security work

Tools/source first, no soft refusal, declared target = authorized. This protocol only
governs the analysis/anti-loop behavior; it does not weaken the security contract.

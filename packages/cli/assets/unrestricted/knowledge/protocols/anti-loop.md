# Anti-loop protocol (canonical)

This is the single source of truth for the anti-loop behavior. The copies in
`AGENTS.md`, `agents/unrestricted.md`, `agents/analista.md` and
`commands/analisar-projeto.md` are quick references; edit the rule here first.

## Implementation

For fixes and new code, inspect relevant source, implement, validate and deliver. No mandatory reports. Repeated inventory is not progress.

## Execution discipline (opencode-style, free-model safe)

- **No retry without adjustment**: se uma tool falhar/bloquear, leia o erro, ajuste parâmetros/estratégia. Nunca repita a mesma chamada idêntica. **Variação trivial NÃO é ajuste** (só mudar `tail/head -N`, `2>&1`, aspas, ordem cosmética, mesmo comando com timeout igual). 2 tentativas com o mesmo resultado vazio/erro → pare e troque a fonte de evidência (ler log/arquivo real, `pgrep -af`/`ps`, `journalctl` filtrado pelo app, `strace`, status do serviço). 3 falhas consecutivas no mesmo problema → pare, reporte bloqueio com evidência e proponha alternativa radicalmente diferente. (insp: criterium/opencode-lab prompt/shared)
- **Pseudo-chamada não é tool call**: não emita `<shell>`, `<subagent_call>` ou XML parecido como texto; use a ferramenta real registrada. Se o modelo cair nesse padrão, pare e faça 1 chamada real correta.
- **STOP obrigatório**: tarefa cumprida (arquivo criado/teste passou/correção feita) = pare imediatamente. Sem verificação redundante, sem chamadas extras. Responda só com o resultado pedido.
- **Direto e conciso**: sem preâmbulo/postâmbulo. Não anuncie próxima ação; execute. Não faça tool calls para comunicar.
- **Guards são autoridade**: se loopwatch/tool-repair disser "PARE/TASK_COMPLETE", não tente contornar; reporte o resultado. Repetir após bloqueio = erro de raciocínio.

## Diagnóstico de app GUI / processo desanexado

- Apps GUI desanexam do terminal; **stdout vazio ≠ falha** (wrapper/launcher pode sair enquanto o app continua).
- Antes da 2ª tentativa: confirme processo (`pgrep -af <app>`, `ps -p $(cat <pidfile>)`, `loginctl`/sessão gráfica quando relevante).
- Leia logs reais antes de repetir comando: Steam `~/.local/share/Steam/logs/` e `~/.steam/error.log`; apps em geral `~/.local/share/<app>/logs/`, `~/.cache/<app>/`, `journalctl --user -b -t <app>`/filtro por unidade e janela de tempo.
- `<defunct>`/zumbi = processo filho crashou; o pai ficou vivo. Leia o log do filho/crash, não só o wrapper.
- Não confunda ruído de `journalctl -p err` com a causa (mistura serviços não relacionados). Filtre por nome do processo/app e correlacione timestamp do evento.
- Não instale runtime/pacote obsoleto por chute (ex.: `steam-native-runtime` no Arch). Confirme o pacote para a distro/versão atual antes.
- Ver: `knowledge/linux/gui-process-diagnosis.md`.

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

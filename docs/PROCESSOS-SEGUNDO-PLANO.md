# Processos em Segundo Plano

Avaliação do modelo de execução em background do fork: o que continua rodando quando a
interface trava ou fecha, e o que acontece quando a interface é reaberta enquanto há trabalho
em andamento.

Referências de código: `Makai_coder/packages/{client,cli,core,process-daemon,server,desktop}/src`.

## Resumo

- O servidor roda como **processo próprio, destacado** (`detached: true` + `unref`), separado da
  TUI/desktop. A interface apenas conecta a ele por HTTP/WebSocket.
- Travar ou fechar a interface **não** para o servidor nem os processos que ele gerencia
  (terminais persistentes, comandos de ferramenta, jobs de background da sessão).
- Reabrir a interface **não reinicia** nada: ela redescobre o serviço existente pelo arquivo de
  registro e reconecta. Troca só ocorre por versão incompatível, com handoff dos terminais.
- Os terminais PTY persistentes ficam num **daemon separado** (`opencode-pty`) que sobrevive à
  morte do servidor, inclusive para reinício do serviço.
- Ponto de atenção real: o registro de serviço (auto-encerramento) e o fechamento do PTY da
  sessão quando a sessão é encerrada pelo servidor.

## Arquitetura observada

### 1. Serviço do servidor é processo destacado

`packages/client/src/service-contender.ts` (14-43): o cliente sobe o servidor com

```
spawn(command, args, { detached: true, windowsHide: true, stdio: ["ignore","ignore","pipe"], env })
...
child.unref()
```

`detached` cria um novo grupo/sessão de processo e `unref` desliga o filho da árvore de vida do
pai. Quando a TUI é fechada ou morre, o servidor não recebe SIGHUP do terminal e continua vivo.

No Windows, `windowsHide` + `detached` criam o processo fora do job/consola do pai; fechar a
janela da interface não encerra o servidor.

### 2. Descoberta por arquivo de registro

`packages/cli/src/services/service-registration.ts`: o servidor grava `service.json`
(url, pid, versão, senha, permissão 0600) em `$XDG_STATE_HOME/makai/service.json`
(`fallback()` em `packages/client/src/service-probe.ts`). O registro é o contrato completo: um
cliente que o leia sabe como conectar.

Consequência: reabrir a interface é **descobrir**, não **iniciar**. `Service.discover`
(`packages/client/src/effect/service.ts:25`) só lê o registro e faz health check; nunca sobe
processo.

### 3. Reuso x substituição

`packages/client/src/service-probe.ts` `decide()` (22-30):

- versão incompatível → `replace` (com `pty: "handoff"` se o serviço está pronto, senão `clear`);
- serviço incompatível (protocolo de health) → `fail` com pedido de atualização/reinício explícito;
- serviço pronto → `reuse`;
- iniciando → `wait`;
- falhou → `fail`.

Ou seja, uma interface nova **reutiliza** o serviço existente. Só há substituição quando a
versão exige, e nesse caso os terminais persistentes são transferidos (handoff), não perdidos.

`Service.ensure` (`packages/client/src/effect/service.ts:49`) só escala para spawn quando não há
serviço descoberto.

### 4. Auto-encerramento do servidor substituído

`service-registration.ts` (50-80): o servidor que registrou re-checa o arquivo a cada 5 s
(`Effect.repeat(Schedule.spaced("5 seconds"))`). Se outro processo o substituiu
(`owns(found)` falso), ele **encerra a si mesmo** (`options.shutdown`). Isso evita dois servidores
disputando a mesma base. É intencional e só dispara quando alguém de fato substituiu o registro.

### 5. Daemon PTY persistente

`packages/core/src/persistent-pty/daemon.ts` (270-307): o daemon `opencode-pty` também é
`spawn(..., { detached: true, stdio: "ignore" })` + `unref`. Terminais persistentes vivem nele,
com estado autoritativo em `libghostty-vt` (`packages/process-daemon/README.md`). O dono é único;
na troca de serviço, `prepare_handoff` passa a posse adiante (ticket com expiração) em vez de
matar os terminais (`daemon.ts:422-475`).

### 6. Desktop

`packages/desktop/src/main/service/background-service.ts`: no boot adota um serviço compatível já
existente (`adopt`) e só então verifica com `ensure("initial")` (que também conclui handoff).
Reconexão usa `ensure("reconnect")`, que reaproveita o que já está de pé.

## Verificação por cenário

| Cenário | Resultado | Base |
| --- | --- | --- |
| Interface trava (UI congela) | Servidor e jobs seguem | Serviço é processo separado (`detached`+`unref`) |
| Interface fecha/crash | Servidor e jobs seguem | `unref` desliga da árvore do pai |
| Reabrir a interface | Reconecta, não reinicia | `discover` lê `service.json`; `decide` → `reuse` |
| Atualização de versão | Substitui com handoff de PTY | `decide` → `replace` + `pty: "handoff"` |
| Serviço trocado por outro | Antigo se encerra em até 5 s | `service-registration.ts` repeat 5 s |
| Reinício do serviço | Terminais persistentes sobrevivem | handoff no daemon PTY |

## Pontos de atenção e melhorias

1. **Janela de auto-encerramento (até 5 s).** Após substituição, o antigo serviço pode continuar
   até 5 s processando comandos antes de encerrar. O handoff cobre os PTYs, mas comandos de
   ferramenta em execução nesse intervalo não têm garantia explícita de handoff. Se isso importa,
   reduzir o intervalo ou checar o registro antes de aceitar trabalho novo.

2. **Escopo do trabalho de background.** Jobs de background de sessão e comandos de ferramenta
   dependem do processo do servidor. Enquanto o servidor vive, sobrevivem à interface; mas um
   restart do serviço (item acima) é o único evento que pode interrompê-los. Para trabalho que
   precisa sobreviver a restart do serviço, usar terminal persistente (daemon PTY) em vez de job
   efêmero do servidor.

3. **PTY da sessão vs PTY persistente.** `packages/server/src/routes.ts:80` indica que o
   encerramento de uma sessão para seus comandos. É o fechamento de sessão, não da interface. Um
   trabalho que deve sobreviver ao fechamento da sessão precisa ser destacado para o daemon
   persistente.

4. **Registro órfão.** Se `service.json` aponta para um pid morto, `probeResult` devolve
   `service: undefined` e o cliente redispara/sobe de novo. Comportamento correto, mas a primeira
   abertura após crash pode ter atraso de spawn (`spawnDelay` 5 s, `service-timing.ts`).

## Conclusão

A arquitetura já atende ao objetivo central: **interface travando não interrompe trabalho em
segundo plano**, e **reabrir a interface não reinicia o que estava rodando**. O que falta não é
reduesenho, e sim decidir, para cada tipo de trabalho, onde ele deve viver: job efêmero do
servidor (morre no restart do serviço) ou terminal persistente do daemon PTY (sobrevive a tudo
menos ao encerramento da sessão). O único evento que interrompe trabalho do servidor é a
substituição de serviço, e é justamente onde há a janela de 5 s a revisar.

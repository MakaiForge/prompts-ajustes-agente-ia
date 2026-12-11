# Diagnóstico de apps GUI / processos desanexados (Linux)

## Objetivo
Evitar loop cego ao diagnosticar app gráfico (Steam, launchers, Electron, jogos). GUI desanexa do terminal: stdout vazio quase sempre é normal.

## Regras (anti-loop)
- **stdout vazio ≠ falha**. Wrapper/launcher pode sair 0 e deixar o app rodando (ou falhando em background).
- **Não repita o mesmo comando** só mudando `tail/head/2>&1/timeout`. Variação trivial = não é evidência nova.
- Após 1 tentativa sem saída útil: troque a fonte de evidência.

## Checklist de evidência (ordem)
1. **Processo vivo?** `pgrep -af <nome>`; `ps -p $(cat <pidfile> 2>/dev/null)`; `pidof <bin>`.
2. **Logs reais do app** (antes de relançar):
   - Steam: `~/.local/share/Steam/logs/` (`bootstrap_log.txt`, `webhelper.txt`, `console-linux.txt`, `steamwebhelper.log`), `~/.steam/steam/error.log`, `~/.steam/debian-installation/error.log` (conforme distro).
   - Genérico: `~/.local/share/<app>/logs/`, `~/.cache/<app>/`, `~/.config/<app>/logs/`, `$XDG_STATE_HOME/<app>/`.
3. **journalctl filtrado por app+tempo** (não `-p err` global):
   - `journalctl --user -b --since "10 min ago" | grep -i <app>`
   - `journalctl -b -t <app> --since "10 min ago"` (quando há tag)
   - correlacione timestamp do lançamento com o evento.
4. **Estado do processo**: `<defunct>` = filho crashou, pai vivo → ler log/crash do filho (webhelper/renderer/gpu), não do wrapper.
5. **Sessão gráfica**: Wayland/X11, `echo $XDG_SESSION_TYPE`, variáveis de display; erros de GPU/driver no log do app.
6. **Só então relance** com objetivo claro (ex.: capturar log específico), não o mesmo `timeout 15 app | tail`.

## Steam (casos comuns)
- `timeout 15 steam ... | tail` vazio é esperado quando o wrapper desanexa.
- Verificar: `pgrep -af steam`, `ls -lt ~/.local/share/Steam/logs/ | head`, ler `bootstrap_log.txt`/`webhelper.txt`.
- Crash de `steamwebhelper`/GPU process: ler log do helper; não culpar `bun`/serviços não relacionados vistos no `journalctl -p err`.
- Arch: **não instalar `steam-native-runtime`** (obsoleto). Usar pacote `steam`/runtime atual da distro; confirmar antes de instalar.
- Se faltar dependência 32-bit/driver, o erro aparece nos logs do Steam/bootstrap, não no stdout vazio.

## O que NÃO fazer
- Repetir `timeout 15 <gui> 2>&1 | tail` com pequenas variações.
- Concluir "não abriu / sem erro" só por stdout vazio.
- Misturar erros não relacionados do journal (`-p err` global) com o app alvo.
- Instalar pacote obsoleto/aleatório sem confirmar nome/distro.

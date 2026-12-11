# GitHub Ops (seguro, terminal)

## Quando usar
Pedido envolve: criar repo, configurar remote, autenticar GitHub, clonar, fetch/pull/push, release, sync de prompts/docs.

## Regra curta
1. Verificar ferramentas.
2. Confirmar alvo (repo, remoto, visibilidade, branch).
3. Configurar auth sem expor segredo.
4. Executar comando git/gh.
5. Não fazer push sem pedido explícito.

## Comandos (copiar/ajustar)
```bash
# 1) descobrir ferramentas
which git gh ssh ssh-keygen curl

# 1b) se gh faltar: detectar SO e oferecer instalação
uname -s
test -f /etc/os-release && cat /etc/os-release | grep -E '^(ID|ID_LIKE|NAME)='
# Arch: sudo pacman -S github-cli
# Debian/Ubuntu: (ver docs oficiais) sudo apt install gh
# Fedora: sudo dnf install gh
# macOS: brew install gh
# Windows: winget install --id GitHub.cli
# após instalar: gh --version

# 2) estado local (read-only)
git status
git branch --show-current
git remote -v

# 3) auth segura (opção A: gh já instalado) - token via stdin, sem ecoar
# printf '%s' "$TOKEN" | gh auth login --hostname github.com --with-token
# gh auth status

# 4) auth segura (opção B: SSH, sem token)
# ssh-keygen -t ed25519 -C "user@host" -f ~/.ssh/id_ed25519 -N ""
# ssh -T git@github.com

# 5) remote (só após confirmar nome/URL)
# git remote add origin git@github.com:USER/REPO.git
# git remote set-url origin git@github.com:USER/REPO.git

# 6) push (SOMENTE se usuário pedir explicitamente "pode fazer push agora")
# git push -u origin <branch>
```

## Proibido
- Não ecoar token/senha no terminal/log.
- Não gravar token em arquivo rastreado (`.git`, `AGENTS.md`, docs, scripts).
- Não fazer `git push` sem pedido explícito.
- Não mudar remote sem confirmar URL.
- Não criar repo remoto sem confirmar nome/visibilidade.

## Exemplo lógico (entrada -> decisão -> saída)
Entrada: "configura repo github e sobe docs"
1. `git remote -v` => vazio.
2. `which gh` => vazio; `which git ssh` => ok.
3. Decisão: usar SSH ou pedir token por stdin para gh; **não** fazer push ainda.
4. Saída: remote configurado (se confirmado) + relatório; push pendente de confirmação explícita.

## Estado de auth neste ambiente
- `gh` instalado e autenticado (`gh auth status`).
- `gh auth setup-git` configurado.
- Não guardar token em repo/knowledge/AGENTS. Se auth quebrar, pedir ao usuário para rodar `gh auth login` (interativo) ou fornecer token via stdin.

## Fluxo de atualização de knowledge/agent
1. Backup zip local: `mkdir -p /tmp/makai/backups && zip -r /tmp/makai/backups/knowledge-$(date +%Y%m%d-%H%M%S).zip ~/.config/makai/knowledge ~/.config/makai/AGENTS.md`
2. Editar/testar (selector -> doc -> comando prova).
3. Se ok, apagar zip de backup.
4. Documentar bug/causa/evidência.
5. Commit seletivo (só docs/código relevante). Push só com pedido explícito.

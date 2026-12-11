# Checklist: Pré-Commit

## Objetivo
Verificações rápidas antes de cada commit. Não pule — cada item já pegou erro seu um dia.

- [ ] `git diff` — o que vai ser commitado está correto?
- [ ] Nenhum `console.log`, `dbg!`, `eprintln` esquecido
- [ ] Lint passou? `eslint .` / `ruff .` / `cargo clippy`
- [ ] Tipos checados? `tsc --noEmit` / `cargo check`
- [ ] Testes passam? `npm test` / `cargo test`
- [ ] Nenhum arquivo binário ou `.env` incluído
- [ ] Mensagem de commit clara: `tipo(escopo): resumo`
- [ ] `git add` incluiu só os arquivos certos (sem `node_modules/` ou `target/`)
- [ ] Se quebrou algo, avisou o time? (só se for projeto em equipe)

## Ideias reutilizáveis para MakaiCode
Rodar `cargo clippy` + `cargo test` antes de commit no motor. `tsc --noEmit` antes de commit na UI.

## O que NÃO se aplica
- Projetos pessoais sem testes podem pular a linha de testes (mas é melhor ter testes)
- WIP commits podem pular lint se for salvar progresso (mas marcar como `wip:` na mensagem)

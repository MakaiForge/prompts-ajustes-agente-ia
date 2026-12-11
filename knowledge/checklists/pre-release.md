# Checklist: Pré-Release

## Objetivo
Antes de lançar uma versão (tag, publish, release). Mais completo que pre-commit.

## Build
- [ ] `cargo build --release` (Rust) / `npm run build` (UI) — compila sem erros
- [ ] Binário/asset gerado e funcional (smoke test manual)
- [ ] Tamanho do binário não cresceu inexplicavelmente

## Testes
- [ ] `cargo test` (todos passando)
- [ ] Testes de integração (se existirem)
- [ ] Teste manual do fluxo principal (instalar, abrir, fechar)

## Versão
- [ ] `package.json` / `Cargo.toml` com versão atualizada (sem `-dev` ou `-snapshot`)
- [ ] CHANGELOG / release notes escritos
- [ ] Tag git criada: `git tag v1.2.3`

## Segurança
- [ ] `npm audit` / `cargo audit` — sem vulnerabilidades críticas
- [ ] Credenciais/tokens removidos do código
- [ ] `.env` não está no build

## Compatibilidade
- [ ] Testado no(s) sistema(s) alvo (Linux, Windows se aplicável)
- [ ] Breaking changes documentados (se houver)
- [ ] Dados de usuário migrados? (se mudou schema)

## Ideias reutilizáveis para MakaiCode
- Release do motor MakaiCode: `cargo build --release` + `cargo test` + smoke test com wallpaper real
- Release da UI Electron: `npm run build` + testar em XFCE/Cinnamon + verificar IPC

## O que NÃO se aplica
- Projetos pessoais sem usuários podem pular o CHANGELOG formal
- Se não tem breaking changes, pode pular a documentação de migração

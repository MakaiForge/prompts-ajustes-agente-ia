# CI/CD — Conceitos Gerais

## Objetivo
Pipeline de Integração Contínua (CI) e Deploy Contínuo (CD): automatizar verificação e entrega do código. Não é sobre ferramentas — é sobre confiança.

## Conceitos-chave
- **Pipeline**: sequência de etapas (lint → test → build → deploy) que rodam automaticamente
- **Fast-fail**: se uma etapa falha, as subsequentes não rodam — economia de tempo
- **Cache de dependências**: `node_modules/`, `target/`, `~/.cache/` — sem cache, cada pipeline baixa tudo de novo
- **Matrix build**: testar em múltiplas versões (Node 18/20/22, Ubuntu/Windows/macOS)
- **Paralelismo**: stages independentes rodam em paralelo (jobs separados no GitHub Actions)
- **Self-hosted runner**: servidor próprio para rodar pipelines (evita fila, tem GPU)
- **Artefatos**: outputs do build (binários, relatórios) preservados entre stages

## Como funciona
1. **Trigger**: push em branch, PR aberto, schedule (cron) — cada plataforma tem seus eventos
2. **Lint + Format**: `eslint`, `prettier`, `ruff` — falha rápido se estilo errado
3. **Typecheck**: `tsc --noEmit`, `cargo check` — erros de tipo antes de testar
4. **Test**: unitários (rápidos, sem dependências) + integração (API, banco) + e2e (browser)
5. **Build**: compila o binário/asset — verifica se o build não quebrou
6. **Deploy**: apenas na branch `main` / tag `v*` — sobe para produção

## Ideias reutilizáveis para MakaiCode
- GitHub Actions para MakaiCode: matrix com `ubuntu-latest` + `windows-latest` (cargo test)
- Cache `~/.cargo/` e `target/` no workflow Rust — sem cache, build demora 10x
- CI separado para UI (Node + Electron) e motor (C++/Rust) — não misturar
- Pipeline < 10 minutos: se passar disso, paralelizar ou reduzir testes e2e
- Fast-fail: lint primeiro, depois typecheck, depois teste, depois build

## O que NÃO se aplica
- CI não substitui testes locais — "rode antes de push"
- CD automático para produção é perigoso sem testes de integração robustos
- Matrix build para 10+ versões é desperdício — testar só LTS + atual

# MAKAI IMPLEMENTATION DECISIONS

Registro de decisões arquiteturais/operacionais. Mudar só com nova decisão explícita.

## 2026-12-11 — Decisões iniciais (baseline)

| ID | Decisão | Status | Motivo | Impacto |
|---|---|---|---|---|
| DEC-001 | Bootstrap continuará existindo depois da primeira instalação. | ACEITA | Manutenção/diagnóstico/reparo contínuos. | Bootstrap vira centro de manutenção, não só instalador. |
| DEC-002 | Bootstrap será responsável por instalação, configuração, runtimes, diagnóstico, manutenção e atualizações. | ACEITA | Fonte única para preparo do ambiente. | Exige Runtime/Update services compartilhados. |
| DEC-003 | Agent Lab será área independente para projetos, Git, repositórios, builds e distribuição. | ACEITA | Separar domínio de ambiente vs. gestão de código/projetos. | Nova superfície/serviço, sem misturar com bootstrap. |
| DEC-004 | As duas interfaces utilizarão serviços compartilhados. | ACEITA | Evitar lógica duplicada/UI mentirosa. | Contratos de estado/evento comuns. |
| DEC-005 | Git local será a primeira camada do Agent Lab. | ACEITA | Funciona offline e reduz risco. | GitHub vem depois. |
| DEC-006 | GitHub será integração adicional, com autenticação segura. | ACEITA | Necessidade real de sync/remoto. | Sem token em claro; preferir SSH/gh/fluxo seguro. |
| DEC-007 | Não configurar remote automaticamente. | ACEITA | Evitar push/repo errado. | Remote exige ação explícita do usuário. |
| DEC-008 | Não executar push automaticamente. | ACEITA | Segurança/controle. | Push só por comando confirmado. |
| DEC-009 | Atualizações devem utilizar manifestos verificáveis. | ACEITA | Integridade/compatibilidade. | Exige schema de manifesto. |
| DEC-010 | SHA256 não substituirá verificação de assinatura e origem. | ACEITA | SHA256 não prova origem. | Assinatura/origem entram no design do Update Service. |
| DEC-011 | Linux x86_64 será o primeiro alvo de implementação e validação. | ACEITA | Ambiente atual e menor risco. | Windows/macOS depois com implementação própria. |
| DEC-012 | Windows e macOS deverão possuir implementações próprias, sem depender de scripts Bash. | ACEITA | Portabilidade real. | Wrappers PowerShell/serviço nativo conforme necessário. |
| DEC-013 | Nenhuma interface poderá apresentar progresso fictício. | ACEITA | Confiabilidade operacional. | UI só mostra estado real/medido. |
| DEC-014 | Operações destrutivas exigem confirmação. | ACEITA | Evitar perda de dados/config. | CLI/UI devem pedir confirmação. |
| DEC-015 | Nenhuma operação de manutenção deve depender obrigatoriamente da IA. | ACEITA | Determinismo/offline. | Bootstrap/update/git funcionam por comandos/serviços. |

## 2026-12-11 — Decisões operacionais de segurança
| ID | Decisão | Status | Motivo | Impacto |
|---|---|---|---|---|
| DEC-016 | Não usar/persistir/exibir tokens/segredos encontrados em mensagens ou arquivos. | ACEITA | Segurança. | Token GitHub fornecido no chat foi ignorado; nenhum push/auth realizado. |
| DEC-017 | Não alterar remotes Git sem autorização explícita. | ACEITA | Evitar vazamento/publicação acidental. | Repo local permanece sem remote configurado. |
| DEC-018 | Assets `packages/cli/assets/mcps/**` são gitignored; fonte rastreada deve existir para fixes críticos. | ACEITA | Reprodutibilidade do fix MCP Python. | `assets/scripts/mcp-python-setup.sh` é a fonte rastreada; bootstrap copia para runtime. |

## 2026-12-11 — Requisito arquitetural Electron/CLI
| ID | Decisão | Status | Motivo | Impacto |
|---|---|---|---|---|
| DEC-019 | Bootstrap Center e Agent Lab são interfaces gráficas nativas do Makai Desktop (Electron), não páginas web independentes/HTML externas. | ACEITA | Requisito do produto; consistência com desktop. | Implementar em `packages/desktop`/`packages/app` usando padrões existentes. |
| DEC-020 | Lógica operacional em serviços compartilhados; Electron acessa via APIs internas/IPC tipado existentes. | ACEITA | Paridade CLI/GUI e segurança. | Renderer sem operações privilegiadas diretas; Main/serviços executam. |
| DEC-021 | CLI/TUI são experiências administrativas adaptadas por plataforma (Linux/Windows cmd/PowerShell/macOS/SSH); não replicar visual Electron em terminal limitado. | ACEITA | Capacidades diferentes por ambiente. | Adaptadores por ambiente; mesma semântica de operação. |
| DEC-022 | Paridade funcional para operações essenciais (diagnóstico/status/install/update/reparo/git status/fetch/pull/push conforme permissão/logs/integridade). | ACEITA | Resultados equivalentes. | Mesmas regras de segurança e mesmo estado persistente. |
| DEC-023 | Ordem de implementação: Core compartilhado -> integração IPC -> interface Electron -> adaptadores terminal. | ACEITA | Evitar segunda arquitetura paralela. | Roadmap deve priorizar serviços/contratos antes de UI. |

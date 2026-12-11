# Índice da documentação

Ponto de entrada dos documentos em `docs/`. Anexe/consulte estes arquivos ao pesquisar ou
melhorar o fork. Cada item traz o que o documento cobre e quando abri-lo.

## Visão geral e referência
- **ARQUITETURA.md** — arquitetura do Makai Coder (pacotes, camadas, fluxo). Abra para entender a estrutura.
- **REFERENCIA-COMPLETA.md** — referência completa para handoff (alguém externo entender o projeto inteiro).
- **STATUS-HANDOFF.md** — estado real do projeto para quem não tem acesso à máquina.
- **MODULARIZACAO.md** — plano de modularização/organização e portabilidade.

## Instalação e execução
- **SETUP.md** — pré-requisitos e setup de dev.
- **PRIMEIRO-BOOT.md** — fluxo da primeira execução (o que o binário instala sobe sozinho).
- **LOCAL-DEV.md** — artefatos locais de desenvolvimento.
- **PLANO-BINARIO-COMPLETO.md** — plano de distribuição autossuficiente (Linux/Windows).
- **thirdparty/** — pacotes de terceiros baixados pelo Downloader (`runThirdPartyDownloader`): `README.md` (visão geral), `INVENTARIO.md` (pacotes/versões/estado), `DISTROS.md` (deps por distribuição) e `RELEASE-V2.md` (verificação da release + publicação V2). Complementa `BOOTSTRAP-THIRDPARTY-PACKAGES-PLAN.md`.

## Configuração e caminhos
- **LINKS-SIMBOLICOS.md** — regra de "nenhum caminho absoluto de máquina"; config/bootstrap/scripts simbólicos.
- **MCP.md** / **MCP-SISTEMA.md** — MCP: onde está no código e como o sistema funciona.
- **MCP-BACKUP-ROLLBACK.md** — runbook pessoal do operador (não upstream): mapa source/runtime/config/descoberta, o que entra no backup, tratamento de segredos, hashes, plano de rollback em 6 passos e teste em cópia isolada.
- **MCP-AVALIACAO-GF.md** - avaliacao MCP a MCP (2026-12-07): correcoes (gf-tools, traducao), GrandFantasia (cliente, makai.dll, traducao PT), erros observados e a sonda generica `mcp-probe.ts`.
- **MCP-GF-DADOS.md** - tools de dados do GrandFantasia no MCP gf-tools (gf_data.py): leitura (personagem, inventario, item, NPC, loja, cena, colecao, lookup) e escrita com dry_run+confirm (correio com registro na colecao, gold, loja, spawn de NPC com C_Npc/T_Npc do cliente, publicacao no updater), config portavel, encoding Big5, bugs corrigidos e verificacao.
- **GF-ARQUIVO-FANTASIAS.md** - diagnostico do arquivo de fantasias (collection): camadas S/C_Collection + S/C_Item + banco + updater + ZoneServer, achados no 761 (kind vazio, fantasias sem item), a tool `gf_collection_audit` e a correcao proposta.
- **MCP-TRADUCAO-LOOKUP.md** - tool `traducao_lookup` no MCP traducao: consulta os lookup*.ini da Makai.dll (chave Big5 -> PT) com pastas via GF_LOOKUP_DIR, formato do lookup, verificacao e limites.
- **FREEBUFF-INTEGRACAO.md** — estudo do Freebuff como provider ao lado do opencode2api (ecossistema, viabilidade, passos, regra de revisão).
- **opencode2api/** — engenharia completa do 2API em subcategorias (index próprio em `opencode2api/INDEX.md`): identidade/TLS, free tier por IP, self-healing, egress (pool/proxy/relay), protocolos, configuração, operação, estado nesta máquina e projetos alternativos (com clones em `opencode2api/projetos/`).
  - **opencode2api/12-app-e-warp.md** — aba nativa 2API no app, binário real (v1.5.2) vs árvore v2.0.10, pool/rotação WARP, teste de carga de 5 chats paralelos e multi-agente.

## Fontes externas aproveitadas
- **SKILLS-SEO.md** — integração das 26 skills de SEO do `claude-seo` (MIT) como skills nativas, com runtime Python isolado, launcher Windows/Linux e caminhos relativos (sem caminho fixo de máquina).
- **ADAPTACOES-T3CODE.md** — o que foi estudado no `pingdotgg/t3code` e implementado aqui: `packages/source-control` (forges/PR), `packages/acp-client` (ACP como cliente) e `packages/evals` (avaliação de comportamento), com testes e verificação.
- **EVAL-OPENBOT.md** — avaliação do `CopilotKit/OpenBot` (workspace self-hostable de AI coworkers): arquitetura, protocolos (AG-UI, MCP OAuth), mecanismos reutilizáveis por um CLI de agente e a decisão de o que trazer (ou não).

## Agentes e regras
- **agents/README.md** — porta de entrada: regras de agente, bug de ferramentas, estado atual e melhorias. Abra primeiro para assuntos de agente.
- **agents/REGRAS.md** — frontmatter, campos, permissions, camadas de regra e como escrever uma regra que pega.
- **agents/FERRAMENTAS-BUG.md** — bug de ferramenta não responde (fluxo real, causa, correção, pendências).
- **agents/ESTADO-ATUAL.md** / **agents/MELHORIAS.md** — inventário atual e plano do melhor agente local.

## Interface e correções
- **OTIMIZACOES.md** — registro contínuo de otimizações/correções (sintoma, causa, correção, verificação).
- **CORRECOES-SERVICO-UPDATER-CLI.md** — correções de serviço (porta explícita), updater/uninstall (caminho do binário) e ambiente de teste do CLI.
- **BUGS-UI.md** / **BUGS-COMPACTACAO.md** / **BUGS-FERRAMENTAS.md** — bugs de interface, de compactação e de ferramentas que não respondem (fluxo real, causa, correção, pendências).
- **BUGS-AGENTE-LOOP-TOOLREPAIR-2026-12-11.md** — sessão que "para no meio do raciocínio": loop de tool-repair (`shell` recebendo `code`, `bash`→`shell` repetido), nomes de tool corrompidos, erro 2API `input/10/output`, compactação sem summary e anomalia `executed:false`; causa raiz e correções.
- **BUGS-UI-WALLPAPER-ANIMADO.md** — foto animada desligava a transparência: `data-makai-wallpaper-active` não era posto no ramo animado de `applyDom` nem em `nextWallpaper`; correção em `wallpaper.tsx` + teste de regressão.
- **GPU-ACELERACAO.md** — GPU/aceleração no Electron (X11 e Wayland).
- **IA-LOCAL-OTIMIZACAO-RX580.md** — IA local (Qwen3.5-9B-Uncensored no Ollama): modelo de raciocínio, otimização do serviço (flash attention, KV q8_0, contexto) com medição antes/depois, e uso da RX 580 via Vulkan como VRAM extra (verificado: 19.6 GiB somando as duas placas); o que resolve (capacidade) e o que não (velocidade).
- **IA-LOCAL-ANTICENSURA.md** — modelo local anti-censura: por que `uncensored` ainda recusa (treinamento), template de chat correto (GGUF direto), system prompt firme, `think:false` e amostragem solta; artefato editável em `~/.config/makai/models/`; resultados medidos e limites honestos.
- **VOICE.md** — voz/áudio/microfone.

## Avaliações e estado
- **AVALIACAO-OPENBOT.md** — avaliação do CopilotKit/OpenBot (pesquisa; nada integrado).
- **KNOWN-UPSTREAM-ISSUES.md** — problemas conhecidos herdados do upstream (o que é nosso e o que não é).
- **CPU-ALL-CORES.md** — uso de CPU enxergando todas as CPUs (topologia/núcleos lógicos).
- **PROCESSOS-SEGUNDO-PLANO.md** — sobrevivência de trabalhos em segundo plano quando a interface trava/reinicia (spawn detached, handoff de PTY, quando um processo é interrompido).
- **CORRECOES-CLI-SERVICO-E-INSTALACAO.md** — correções de CLI, serviço e instalação.

## Greenhill (Sonic overlay)
- **GREENHILL-QUALITY-PLAN.md** / **GREENHILL-SONIC-OVERLAY.md** — plano e estado do overlay estilo Sonic no Greenhill.

## Planejamento
- **PLANO-AJUSTES.md** / **PLANO-INTERFACE-E-SISTEMA.md** / **FORK-DECISOES.md** — planos e decisões do fork.

## Validação
- **VALIDACAO.md** — checklist de validação global (rodar antes de entregar).

## Fork Makai: MCPs e inteligência (2026-12-09/10)
- **GF-GRAPHICS-ANALYZER.md** — MCP `gf-gfx` (read-only): inventário, parsing Gamebryo/NetImmerse (NIF/KF/KFM/SMP/FSM/BSG/XMF), validação em lote retomável e export NIF→OBJ; 9 tools, selftest `fails=0`, integrado em 3 `mcp-index`, build e bootstrap.
- **MAKAI-DEV-INTELLIGENCE.md** — MCP `dev-intel` (14 tools): audit/mapa/busca/símbolos/diagnósticos (read-only), memória/learning em `$MAKAICODE_DATA_DIR/dev-intel/`; `confirmed` só com evidência; integrado em catálogo/índices/knowledge.
- **MCP-INTELLIGENCE-ENGINE.md** — `McpIntelligence` (registry BM25-like + decisões KEEP/ACTIVATE/DEFER/…) e progressive discovery no router (`mcp_search_tools`/`get_tool_details`/`list_active_tools`/`call_tool`); 25 testes.
- **MAKAI-FORK-IMPLEMENTACAO-REGISTRO.md** — registro consolidado de gf-gfx + dev-intel + eng-tools e da coerência de infra (catálogo, índices, build.ts/build-node.ts, bootstrap, `.gitignore`).
- **COMPACTACAO-MAKAI-AUDITORIA-2026-12-09.md** — auditoria/pré-implementação do motor de compactação e status final (manifest/compiler/recovery, `memory_anchor`/`compaction_manifest`/`compaction_audit`, template v1|v2), com nota "NÃO REMOVER" para outros bots.
- **agents/ANALISE-BATERIA.md** — bateria única de análise pré-build (`analyze.ts`: oxlint+ast-grep+semgrep+bugs+todo+typecheck), ratchet por baseline, mutation (Stryker) e property-based (fast-check).

## Como usar este índice
1. Procure o tema na lista acima e abra o documento citado.
2. Para bugs/correções recentes, comece por `OTIMIZACOES.md` (é cronológico).
3. Ao adicionar um documento novo em `docs/`, acrescente uma linha aqui.

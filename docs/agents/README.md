# Agentes e regras do Makai

Ponto de entrada da documentação sobre agentes, regras de harness, ferramentas e o bug de
"ferramenta não responde". Tudo que foi descoberto, implementado e o que falta está aqui.

## Documentos
- **REGRAS.md** — como as regras de um agente funcionam: frontmatter, campos, permissions,
  camadas (AGENTS.md, instructions, knowledge, protocols, skills) e como escrever uma regra.
- **FERRAMENTAS-BUG.md** — o bug de ferramenta sem resposta: sintomas, fluxo real no código,
  causa raiz (runtime vs. design), comparação com o openbot, o que foi corrigido e o que falta.
- **ESTADO-ATUAL.md** — inventário dos agentes, knowledge, MCPs e docs existentes hoje.
- **FERRAMENTAS-ROADMAP.md** — catálogo vivo de tools nativas (temos/falta/status/limites) e lotes de implementação.
- **MELHORIAS.md** — varredura comparativa (fontes mais poderosas) e o plano do melhor agente local.
- **MCPS-CODE-QUALITY-WEB-DEV.md** — os dois MCPs novos (ESLint e Lighthouse): o que fazem, requisitos e onde estao registrados.
- **PESQUISA-MCPS-AVALIACAO.md** — procedimento de pesquisa, tabela das 21 MCPs e lacunas (correcao de codigo, web dev).
- **PESQUISA-DOWNLOAD.md** — pesquisa e download: inventário real das tools, fluxo pesquisar->baixar->verificar, fallback e testes.
- **VTUBER-AVATAR.md** — pipeline de avatar 3D/VTuber no Linux e as tools de inspeção/validação.
- **DISTRIBUICAO.md** — build e distribuição: preflight, alvos por plataforma, componentes e nomes.

## Relacionados
- `../BUGS-FERRAMENTAS.md` (relatório resumido), `../KNOWN-UPSTREAM-ISSUES.md` (issues upstream).
- `../INDEX.md` (índice geral de docs).
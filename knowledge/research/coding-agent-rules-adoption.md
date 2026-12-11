# Adoção de referências externas — regras de agente (2026-12-11)

## Fontes estudadas
- `cskwork/coding-agent-rules` (MIT, AGENTS.md/CLAUDE.md, 2026-05): 10 commandments + repository/response rules. Foco: theory-building, surgical changes, root cause, verify-before-done, uncertainty/options, project learnings.
- `FerroxLabs/agents-md` (MIT, AGENTS.md, 2026-05): non-negotiables (no fabrication, disagree on wrong premise, stop when confused), goal-driven execution, tool verification, session hygiene, self-improvement loop.
- `boscorat/opencode-config` (MIT, master, skill `opencode-agent-expert`): schema canônico OpenCode para agents/skills/commands, description como sinal de roteamento, permission matrix, anti-patterns, compatibilidade.
- `opencode.ai/docs/agents` (oficial, 2026): modos primary/subagent/all, merge por ordem, permission rules (last match wins), `system` substitui base prompt, skills discovery, compatibilidade de frontmatter.

## Incorporado (Makai)
- **Não fabricar** caminhos/hashes/APIs/resultados de teste; se não sabe, ler/rodar/checar (`AGENTS.md` Fluxo técnico).
- **Discordar de premissa errada** antes de executar; apontar o conflito e propor alternativa (`AGENTS.md` + `confirmacao-entendimento.md`).
- **Reutilizar antes de reinventar**: buscar util/padrão existente no repo antes de criar abstração nova (`AGENTS.md`).
- **Causa-raiz**: sem sucesso falso, sem silenciar falha, sem patch só de sintoma (`AGENTS.md`).
- **Mudança cirúrgica** explícita: não refatorar/renomear/reformatar código não relacionado (`AGENTS.md`).
- **Verificação reportada**: ao concluir, declarar o que foi verificado e o que não foi (`AGENTS.md`).
- **2 correções falhadas no mesmo problema**: parar, resumir aprendizado, pedir direção mais afiada/reset de contexto (`AGENTS.md`, complementa regra de 3 strikes de ferramenta).
- **Aprendizado com correção do usuário**: registrar regra concreta (thatch/projeto), não lição vaga (`session-continuity.md`).
- **Confirmação de entendimento** reforçada: 2-3 opções quando ambíguo + recomendar a mais simples sustentável; critério de sucesso verificável; premissa errada (`confirmacao-entendimento.md`).

## Rejeitado / não copiado
- **AGENTS.md gigante/monolítico** (Ferrox ~500 linhas de template): rejeitado; Makai mantém núcleo curto + knowledge modular.
- **Substituir anti-censura/permissões/autonomia por "ask before everything"**: incompatível com contrato Makai.
- **Protocolos de changelog `docs/changelog/YYYY-MM/...` obrigatórios** (cskwork): não adotado como regra global; Makai já usa documentação-estudo/thatch/memória conforme contexto.
- **Forçar symlinks CLAUDE.md/GEMINI.md** (Ferrox): não aplicável ao runtime/config Makai.
- **Campos/schema de agent não suportados no runtime alvo** sem validação: não copiados; referência boscorat usada só como checklist de compatibilidade.
- **Menus A/B/C de recusa/alternativa segura**: proibidos pelo contrato Makai.
- **Duplicar regras em vários arquivos**: evitado; cada regra ficou em 1 lugar canônico.

## Compatibilidade OpenCode validada
- Agents markdown em `agents/*.md` com frontmatter + corpo = prompt: compatível.
- Skill/command discovery por caminhos padrão: compatível.
- `description` deve ser sinal de roteamento curto; evitar prompt gigante no description: compatível com prática atual.

## Limitações
- Não executado suite automatizada de modelos (ambiente não forneceu harness de avaliação multi-modelo); validação feita por inspeção de consistência, diff, e checagem de build/assets.
- Padrões dependentes de runtime específico (ex.: subagent delegation obrigatória estilo cskwork) aplicados como orientação, não como mecanismo forçado inexistente.

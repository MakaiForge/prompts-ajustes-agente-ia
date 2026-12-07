# Decisions — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Decisões técnicas são tomadas o tempo todo. Sem registro, a justificativa se perde e decisões são repetidas ou revertidas sem contexto. ADR (Architecture Decision Record) resolve isso.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| ADR (Markdown) | Simples, versionado, buscável | Exige disciplina | Decisões arquiteturais |
| README | Visível, fácil de achar | Desatualiza, não estruturado | Visão geral |
| Issue/PR discussion | Contexto rico, discussão | Fechado, difícil de buscar | Decisões em andamento |
| Código comentado | Contexto imediato | Pode ficar obsoleto | Decisões de implementação locais |

**Ver**: `knowledge/decisions/ADR-001.md`, `knowledge/decisions/ADR-002.md`, `knowledge/decisions/ADR-003.md`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `architecture/` — porque ADRs documentam a arquitetura
- `lessons/` — porque decisões passadas são lições
- `git/` — porque ADRs são commitados junto com a implementação
- `testing/` — porque decisões de teste merecem ADR
- `reason/lessons.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: ADR sem contexto de decisão
**Sintoma**: "Decidimos usar C++ com OpenGL 4.6" — sem dizer POR QUE
**Causa**: ADR vira "nota técnica" em vez de "registro de decisão"
**Solução**: ADR deve ter: contexto, alternativas consideradas, prós/contras, decisão, consequências. Ex: "Escolhemos C++/OpenGL em vez de Rust/wgpu porque o motor C++ já estava implementado e funcionando com 100% de compatibilidade com os shaders WE originais. Rust/wgpu exigiria reescrever o transpiler GLSL (WE dialect → WGSL) do zero, com risco de incompatibilidade."

**Anti-padrão**: ADR desatualizado
**Sintoma**: "O ADR diz X mas o código faz Y"
**Causa**: Decisão mudou mas ADR não foi atualizado
**Solução**: ADR tem status (`proposed → accepted → deprecated → superseded`). ADR-003 (Rust/wgpu) deve estar como `superseded` e ADR-004 (C++/OpenGL) como `accepted`.

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] Decisões arquiteturais importantes têm ADR?
- [ ] ADR tem status (accepted/deprecated/superseded)?
- [ ] Alternativas foram consideradas e documentadas?
- [ ] ADR é referenciado no código? (comentário `// see ADR-004`)

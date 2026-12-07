# Lessons — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Erros se repetem porque o conhecimento não é preservado. Lições aprendidas são o mecanismo de memória do time — sem elas, cada erro é aprendido do zero.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| `lessons/` no conhecimento | Persistente, versionado, referenciável | Exige disciplina para registrar | Toda lição importante |
| Comentário no código | Contexto imediato | Não é buscável, morre na refatoração | Explicação de decisão local |
| Issue no GitHub | Rastreável, discutível | Fechada e esquecida | Bugs específicos |
| README | Visível, primeiro contato | Desatualiza rápido | Visão geral do projeto |

**Ver**: `knowledge/lessons/`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `decisions/` — porque lições viram decisões futuras
- `errors/` — porque erros geram lições
- `code-quality/` — porque lições melhoram qualidade
- `git/conventional-commits.md` — porque mensagem de commit pode referenciar lessons
- `reason/errors.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: Lição sem ação
**Sintoma**: "Sabíamos que isso ia acontecer" — mas não mudou nada
**Causa**: Registrar lição sem criar uma ação preventiva
**Solução**: Toda lição termina com "O que mudar no processo/projeto para evitar?"

**Anti-padrão**: Lição enterrada
**Sintoma**: Lição registrada mas ninguém sabe que existe
**Causa**: Lição em arquivo PDF/Notion/docs que ninguém lê
**Solução**: Lição no `knowledge/lessons/` + referência no `reason/index.md`

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] Cada lição tem data, causa, solução?
- [ ] Lição termina com ação preventiva?
- [ ] Lição é referenciável? (path único, buscável)
- [ ] Última lição foi registrada há <30 dias? (se não, projetou não está aprendendo)

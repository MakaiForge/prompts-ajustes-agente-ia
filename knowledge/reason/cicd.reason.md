# CI/CD — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Garantir que cada alteração no código é verificada (testes, lint, build) e pode ser entregue com segurança. CI/CD não é sobre ferramentas — é sobre confiança: "eu sei que essa mudança não quebrou nada".

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| GitHub Actions | Integrado, gratuito para open-source | Dependente de GitHub | Projetos no GitHub (MakaiCode) |
| GitLab CI | Self-hosted, pipelines complexos | Config YAML verbosa | Times grandes, self-hosted |
| Local shell script | Zero dependência, controle total | Manual, sem histórico | Projetos pessoais pequenos |
| pre-commit hooks | Feedback imediato, local | Só o dev vê, pode pular | Padrões de código |

**Ver**: `knowledge/cicd/`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `testing/` — porque CI roda testes
- `code-quality/` — porque CI roda lint
- `git/` — porque CI dispara em push/PR
- `performance/` — porque CI pode ter benchmark regression
- `reason/testing.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: Pipeline que demora 30+ minutos
**Sintoma**: Desenvolvedor não espera, merge sem CI passar
**Causa**: Testes lentos, build não cacheado
**Solução**: Paralelizar, cachear node_modules/target, testes por camada

**Anti-padrão**: CI que passa mas o software quebra
**Sintoma**: "O CI tá verde mas não funciona"
**Causa**: Testes não cobrem o que realmente importa
**Solução**: Adicionar testes de integração reais (não só unitários)

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] Pipeline tem < 10 minutos?
- [ ] Testes unitários + integração + lint rodam?
- [ ] Cache de dependências (node_modules, target)?
- [ ] Falha rápida (fast-fail): se uma etapa falha, para?

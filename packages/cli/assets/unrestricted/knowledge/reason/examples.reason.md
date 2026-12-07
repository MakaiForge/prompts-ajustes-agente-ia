# Examples — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Teoria sem prática não fixa. Exemplos de código funcionais são a ponte entre a documentação e a aplicação real. Um exemplo vale mais que 1000 palavras de documentação.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| Code snippets no .md | Leve, integrado à doc | Não testável, desatualiza fácil | Exemplos curtos |
| Exemplos executáveis | Testável, sempre funcional | Manutenção extra, build | Exemplos complexos |
| Playground (interativo) | Aprendizado ativo | Caro de manter | Frameworks populares |
| Testes como exemplo | Sempre atualizado, testado | Pode ser complexo demais | Projetos internos |

**Ver**: `knowledge/examples/`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `testing/` — porque exemplos executáveis são testes
- `python/` — porque examples/python/ cobre scripts
- `reason/python.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: Exemplo desatualizado
**Sintoma**: "Segui o exemplo mas não funciona na versão atual"
**Causa**: Exemplo nunca é atualizado com o código
**Solução**: Exemplos executáveis (testáveis) ou remover exemplos antigos

**Anti-padrão**: Exemplo muito genérico
**Sintoma**: "Exemplo de como fazer um loop" — isso não ajuda ninguém
**Causa**: Exemplo que não resolve um problema real
**Solução**: Exemplo baseado em CASO REAL (ex: "Como chamar o motor C++ do Python")

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] Exemplos são executáveis? (pode copiar e rodar?)
- [ ] Exemplos são testados periodicamente?
- [ ] Exemplo resolve um problema específico (não é genérico)?
- [ ] Exemplo tem comentários explicando cada passo?

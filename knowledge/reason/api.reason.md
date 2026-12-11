# API — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Duas aplicações (ou processos) precisam trocar dados de forma estruturada, segura e previsível. A escolha do estilo de API define como os dados fluem, como erros são tratados, e como a evolução é gerenciada.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| tRPC | Tipagem forte, zero boilerplate, subscriptions | Só TypeScript, curva de aprendizado | IPC Electron (MakaiCode UI) |
| REST | Universal, cacheável, ferramentas maduras | Verboso, múltiplos endpoints | APIs públicas, terceiros |
| GraphQL | Query flexível, um endpoint | Complexidade, overfetch controlado | Dados relacionais complexos |
| JSON-RPC | Simples, bidirecional | Sem tipagem automática | IPC entre processos |

**Ver**: `knowledge/api/api-rest.md`, `knowledge/api/api-trpc.md`, `knowledge/api/api-validation.md`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `electron/` — porque tRPC é o padrão de IPC no MakaiCode
- `testing/` — porque APIs precisam de teste de contrato
- `security/` — porque toda API expõe dados
- `nodejs/` — porque o backend da API é Node.js
- `reason/electron.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: API que retorna erro genérico
**Sintoma**: `{ error: "Internal server error" }` sem detalhes
**Causa**: Medo de expor informação interna
**Solução**: Erro detalhado em dev, genérico em prod (com log completo)

**Anti-padrão**: Sem validação de input
**Sintoma**: API aceita qualquer JSON sem schema
**Causa**: "O frontend já valida"
**Solução**: Validar TODOS os inputs no backend com Zod

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] Todo input é validado por schema (Zod)?
- [ ] Erros têm código + mensagem + detalhes?
- [ ] Timeout configurado em todas as chamadas?
- [ ] Versão da API documentada?

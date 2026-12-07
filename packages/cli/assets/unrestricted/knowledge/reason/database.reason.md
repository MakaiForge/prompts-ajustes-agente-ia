# Database — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Persistir dados de forma confiável, com performance e sem corrupção. A escolha do banco define a estratégia de backup, migração e concorrência.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| SQLite | Zero config, um arquivo, transacional | Sem concorrência pesada, sem rede | Desktop apps, cache local |
| JSON file (electron-store) | Simples, legível, sem dependência | Sem queries, corrompe fácil | Config, estado pequeno |
| PostgreSQL | Concorrência, índices, rede | Servidor, config, backup | Apps web multiusuário |
| IndexedDB (browser) | Grande, assíncrono, no navegador | API complexa, só browser | Cache de assets no renderer |

**Ver**: `knowledge/database/`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `errors/sqlite.md` — porque SQLite corrompe (locked, malformed)
- `testing/` — porque banco precisa de migração testada
- `performance/` — porque query lenta destrói UX
- `reason/errors.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: JSON file como banco de produção
**Sintoma**: `store.ts` with `catch { /* ignore corrupt file */ }`
**Causa**: "É só config, não precisa de banco"
**Solução**: SQLite para dados que precisam de consistência; JSON só para config descartável

**Anti-padrão**: Read sem fallback
**Sintoma**: "O app crashou na primeira vez porque o arquivo não existia"
**Causa**: Assume que arquivo sempre existe
**Solução**: Sempre tratar FileNotFound como estado inicial vazio

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] Arquivo corrompido é tratado? (não crashar, recriar)
- [ ] Backup automático antes de escrever?
- [ ] WAL mode ativado no SQLite? (performance)
- [ ] Migrações são versionadas?

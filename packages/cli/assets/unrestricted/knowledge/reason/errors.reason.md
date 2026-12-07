# Errors — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Erros acontecem. O que importa é: o sistema se recupera? O usuário entende o que aconteceu? O desenvolvedor consegue debuggar? Erro silencioso é pior que crash.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| Result type (Rust) | Exaustividade, sem exceções surpresa | Código verboso, `?` operator pode esconder | Operações que SEMPRE podem falhar |
| Exceções (Python/TS) | Stack trace automático, `finally` pra cleanup | Pode ser ignorado, surpresa em runtime | Operações que raramente falham |
| Error boundary (React) | Graceful degradation, fallback UI | Só funciona no React | UI components |
| Logging estruturado | Rastreabilidade, agregação | Overhead, storage | Produção |
| `unwrap()`/`expect()` (Rust) | Crash rápido em dev | Crash feio em prod | Prototipação, testes |

**Ver**: `knowledge/errors/api.md`, `knowledge/errors/electron.md`, `knowledge/errors/python.md`, `knowledge/errors/sqlite.md`, `knowledge/errors/wayland.md`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `python/error-handling.md` — padrões de tratamento de erro Python
- `testing/` — porque erros devem ser testados (`pytest.raises`, `#[should_panic]`)
- `code-quality/logging.md` — porque erro sem log é erro que não existe
- `makaicode/playbook-debugging.md` — playbook de debugging que começa com "leia o erro"
- `reason/code-quality.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: `catch (e) { /* nada */ }` — erro engolido
**Sintoma**: "A função falhou mas não sei por quê"
**Causa**: Preguiça de tratar o erro, acha que "nunca vai acontecer"
**Solução**: `catch { logger.error(e) }` ou `throw` novamente

**Anti-padrão**: Mensagem de erro inútil
**Sintoma**: "Erro: algo deu errado"
**Causa**: Mensagem genérica sem contexto
**Solução**: Incluir qual operação, qual arquivo, qual linha

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] Todo `catch` logs ou propaga o erro? (`grep "catch" | grep -v "logger\|console\|throw"`)
- [ ] Mensagens de erro são específicas? (incluem path, operação, etc.)
- [ ] Error boundaries no React cobrem lazy components?
- [ ] Rust usa `anyhow` ou `thiserror` para erros com contexto?

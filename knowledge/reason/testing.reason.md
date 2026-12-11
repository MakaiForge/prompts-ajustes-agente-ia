# Testing — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Garantir que o código funciona antes do usuário descobrir que não funciona. No MakaiCode, isso é triplamente importante porque temos 3 stacks (Rust, Python, Electron) e centenas de shaders que precisam compilar sem regressão.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| pytest | Simples, fixtures poderosas, parametrize | Lento se muitas integrações | Scripts Python, batch_compile |
| cargo test | Nativo do Rust, rápido | Só Rust | Motor MakaiCode, shaders, transpiler |
| Vitest (React) | Rápido, JSX, mocking | Ecossistema separado | Componentes React |
| Snapshot testing | Detecta regressões visuais | Falso positivo se mudança intencional | Output de shaders (GLSL→WGSL) |
| E2E (Playwright) | Testa o app real | Lento, frágil (UI muda) | Fluxos críticos (apply wallpaper) |

**Ver**: `knowledge/testing/`, `knowledge/python/testing.md`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `python/testing.md` — padrões pytest com fixtures reais (requests, FastAPI)
- `python/profiling.md` — porque teste de performance complementa teste funcional
- `makaicode/playbook-shaders.md` — porque shaders precisam de snapshot testing
- `errors/` — porque erros devem ser testados (testes negativos)
- `code-quality/` — porque teste é termômetro de qualidade
- `reason/python.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: Teste que depende de ambiente externo
**Sintoma**: "Passou na minha máquina, quebrou no CI"
**Causa**: Teste depende de banco, rede, ou arquivos locais
**Solução**: Mock, tmp_path, fixtures com escopo session

**Anti-padrão**: Testar implementação em vez de comportamento
**Sintoma**: Teste quebra quando refatora (embora output seja o mesmo)
**Causa**: Teste mocka método interno em vez de verificar resultado
**Solução**: Testar API pública, não detalhes internos

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] `cargo test` passa sem erros?
- [ ] `pytest --cov` mostra cobertura > 80% nos scripts Python?
- [ ] Snapshot testing cobre todos os shaders WE?
- [ ] Testes rodam offline (sem dependência de rede)?

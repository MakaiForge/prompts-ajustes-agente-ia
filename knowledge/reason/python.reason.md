# Python — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Automatizar tarefas de infraestrutura, build e integração no MakaiCode — scripts de compilação de shaders (batch_compile.py), parsing de JSON de cena, chamada do motor C++ via subprocess, CLI tools. Python é a cola entre os componentes.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| Shell script (.sh) | Zero dependências, execução direta | Lógica complexa vira pesadelo | Comandos simples (< 10 linhas) |
| Python + subprocess | Typing, testes, tratamento de erro, structs complexas | Requer Python instalado | Scripts de build, parsing, integração |
| Rust (CLI) | Performance, binário standalone | Compilação lenta, curva de aprendizado | Ferramentas críticas de performance |
| Node.js/Electron | Já temos no projeto | Runtime pesado pra CLI | Só se já estiver no contexto do Electron |

**Ver**: `knowledge/python/venv.md`, `knowledge/python/packing.md`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `errors/python.md` — porque erros de script são os mais comuns (JSON mal formatado, subprocess quebrado)
- `testing/` — porque scripts de build precisam de teste (ver `python/testing.md`)
- `architecture/` — porque a escolha de arquitetura (script solto vs módulo) define a manutenibilidade
- `wallpaper-engine/tex-decoder.md` — porque o decoder .tex usa LZ4 que é chamado do Python
- `makaicode/shader-preprocessing.md` — porque o batch_compile.py é o entrypoint do pré-processador

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: `except: pass` genérico
**Sintoma**: "O script falou mas não disse por quê"
**Causa**: Bloco `try/except` vazio engole erros
**Solução**: usar `logging.exception()` ou `raise ... from` (ver `python/error-handling.md`)

**Anti-padrão**: subprocess sem timeout
**Sintoma**: script travado esperando o motor C++
**Causa**: `subprocess.run(cmd)` sem `timeout=` nem `AbortController`
**Solução**: `subprocess.run(cmd, timeout=30)` ou `asyncio.wait_for()`

**Anti-padrão**: dados hardcoded em vez de config
**Sintoma**: path do motor escrito literal no código
**Causa**: preguiça de criar argumento CLI
**Solução**: `argparse` ou `click` para argumentos; JSON/YAML para config

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] Todos os `except` logam ou propagam o erro? (`grep "except:" | grep -v "pass\|logger"` deve ser vazio)
- [ ] Todo `subprocess.run()` tem `timeout=`? 
- [ ] Paths usam `pathlib.Path` em vez de concatenação de string?
- [ ] Script principal tem `if __name__ == "__main__":` + `main()`?
- [ ] Dados sensíveis (API keys, tokens) não estão hardcoded?

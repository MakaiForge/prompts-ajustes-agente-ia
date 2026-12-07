# Árvore de Decisão: Tratamento de Erros

## Objetivo
Escolher a estratégia certa pra cada tipo de erro. A pior decisão é tratar todo erro do mesmo jeito.

## Critérios

```
O erro é esperado na operação normal?
├── Sim → O erro faz parte do fluxo?
│   ├── Sim → Use Either (Rust Result) ou Union Type (TS)
│   │   Ex: "arquivo não encontrado" ao listar diretório
│   └── Não → Use try/catch (JS) ou panic (Rust) apenas se for IRRECUPERÁVEL
│       Ex: "config.json mal formatado" no startup
└── Não → O erro é externo (rede, arquivo, permissão)?
    ├── Sim → Use Effect (Effect TS) ou Result com contexto
    │   Ex: "API retornou 500" → retry com backoff + log
    └── Não → É erro de programação (bug)?
        ├── Sim → PANIC / throw — não tente recuperar
        │   Ex: "undefined is not a function" → corrija o código
        └── Não → Use Either (Rust) ou undefined/null (JS) para "sem resultado"
```

## Resumo por stack

| Stack | Erro esperado (fluxo) | Erro externo (I/O) | Erro de programação |
|---|---|---|---|
| Rust | `Result<T, E>` | `Result<T, E>` + retry | `panic!` / `unreachable!` |
| TypeScript | `T \| null` ou `Either` | `try/catch` ou Effect | `throw` + `ErrorBoundary` |
| Python | `Optional[T]` | `try/except` + logging | `raise` (não silenciar) |
| C++ | `std::optional<T>` ou `Expected<T, E>` | `try/catch` + retry | `assert` / `abort` |

## Anti-padrão
- `try { ... } catch { /* vazio */ }` — erro engolido é pior que crash
- `panic!` para erro de I/O esperado (arquivo não encontrado não é panic)
- Retornar `-1` ou `null` sem documentar o significado

## Ideias reutilizáveis para MakaiCode
- Motor Rust: `Result<T, MakaiError>` para decode de .tex (erro esperado). `panic!` só se shader compiler falhar (bug)
- UI Electron: `try/catch` no IPC handler + mostrar toast pro usuário. Nunca `sendSync` sem timeout

## O que NÃO se aplica
- Erro de validação de input do usuário é esperado e deve ser tratado com Either + mensagem amigável
- Erro de configuração (arquivo ausente) no startup é recuperável com fallback (defaults), não crash

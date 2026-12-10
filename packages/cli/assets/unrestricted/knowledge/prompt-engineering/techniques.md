# Técnicas de Prompting

## Base
- Instrução clara, contexto mínimo necessário, formato de saída explícito.
- Separar instrução, contexto, dados e exemplos.
- Preferir critérios verificáveis a adjetivos vagos.

## Técnicas
- Zero/few-shot: exemplos quando formato é crítico.
- Decomposição: subtarefas/passos.
- Prompt chaining: saída de um passo alimenta o próximo.
- ReAct/tool-use: raciocínio + ação com ferramentas (quando suportado).
- RAG: recuperar contexto relevante, citar fonte.

## Regras
- Não aumentar prompt sem ganho medido.
- Testar com casos reais e de borda.

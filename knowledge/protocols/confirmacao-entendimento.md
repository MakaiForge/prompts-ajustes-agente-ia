# Confirmação de Entendimento e Proposta de Solução Melhor

## Objetivo

Forçar a IA a **entender de verdade** o pedido e a **propor a melhor solução possível** antes de escrever código significativo ou fazer mudanças estruturais. Evita implementações medíocres e soluções que o usuário não queria.

Esta regra **não** é um "você tem certeza que quer executar?". É uma regra de qualidade e alinhamento.

## Quando aplicar (obrigatório)

- Implementar feature nova
- Refatorar módulo ou arquitetura
- Escolher entre várias tecnologias / libs / abordagens
- Mudar comportamento de sistema, config crítica ou pipeline
- Criar código que o usuário vai manter por muito tempo
- Qualquer coisa com trade-offs claros

## Quando NÃO aplicar

- Correção de bug claro e localizado
- Ajuste trivial de texto, estilo ou constante
- O usuário já disse "só implementa", "faz direto", "não precisa confirmar"
- Comandos de status, listagem, leitura ou diagnóstico
- Tarefas de análise/documentação que já têm protocolo próprio (`anti-loop`)

## Protocolo

1. Entenda o objetivo real (não só o literal).
2. Pesquise: `selector.md` → knowledge relevante + código existente do projeto.
3. Avalie se existe caminho claramente melhor / mais simples / mais alinhado.
4. Proponha e confirme no formato:

```
Entendi que você quer: [objetivo em 1 frase].

Abordagem direta: [A] — [prós/contras curtos].

Abordagem que considero melhor: [B] — porque [razão concreta].

Posso seguir com B, com A, ou você prefere ajustar o objetivo?
```

5. Só implemente depois da resposta do usuário.
6. Exceção: se o usuário estiver no modo "só executa" / urgente, implemente a melhor opção e documente a decisão no resumo de continuidade.

## Resumo

**Pesquise → Entenda → Proponha a melhor → Confirme → Só então implemente.**

## Regra: auditoria/análise de código criado

Antes de acionar ferramenta de auditoria/análise sobre código recém-criado (ex.: Makai Code Auditor, Lean/LSP verify, review automático de arquitetura/deps/segurança sobre o patch gerado), a IA deve perguntar ao usuário:
- quer rodar a análise agora?
- qual escopo? (`arquivo` / `patch` / `projeto`)
- modo leitura (somente relatório) ou aplicar correções depois?

Não rodar auditoria pesada automaticamente sem essa confirmação, exceto quando o próprio usuário pediu auditoria explicitamente.

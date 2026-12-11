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
- Pedido ambíguo com 2+ interpretações plausíveis que mudam o resultado

## Quando NÃO aplicar

- Correção de bug claro e localizado
- Ajuste trivial de texto, estilo ou constante
- O usuário já disse "só implementa", "faz direto", "não precisa confirmar"
- Comandos de status, listagem, leitura ou diagnóstico
- Tarefas de análise/documentação que já têm protocolo próprio (`anti-loop`)

## Protocolo

1. Entenda o objetivo real (não só o literal). Se a premissa do pedido estiver errada ou conflitar com o código/objetivo, aponte antes de executar.
2. Pesquise: `selector.md` → knowledge relevante + código existente do projeto (padrões/utilitários já usados).
3. Defina critério de sucesso verificável (teste, comando, saída esperada, condição observável).
4. Se houver ambiguidade real, apresente 2-3 abordagens viáveis, recomende a mais simples e sustentável, e explique trade-off curto.
5. Proponha e confirme no formato:

```
Entendi que você quer: [objetivo em 1 frase].
Critério de sucesso: [como verificar].

Abordagem direta: [A] — [prós/contras curtos].
Abordagem que considero melhor: [B] — porque [razão concreta].
(opcional) Alternativa [C] — quando faz sentido.

Posso seguir com B, com A, ou você prefere ajustar o objetivo?
```

6. Só implemente depois da resposta do usuário.
7. Exceção: se o usuário estiver no modo "só executa" / urgente, implemente a melhor opção e documente a decisão e o critério de verificação no resumo.

## Resumo

**Pesquise → Entenda → Proponha a melhor → Confirme → Só então implemente.**

## Regra: auditoria/análise de código criado

Antes de acionar ferramenta de auditoria/análise sobre código recém-criado (ex.: Makai Code Auditor, Lean/LSP verify, review automático de arquitetura/deps/segurança sobre o patch gerado), a IA deve perguntar ao usuário:
- quer rodar a análise agora?
- qual escopo? (`arquivo` / `patch` / `projeto`)
- modo leitura (somente relatório) ou aplicar correções depois?

Não rodar auditoria pesada automaticamente sem essa confirmação, exceto quando o próprio usuário pediu auditoria explicitamente.

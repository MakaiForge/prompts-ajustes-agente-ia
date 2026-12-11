# Prompt Injection / Segurança

## Ameaças
- Instruções maliciosas em páginas/arquivos/README/issues.
- Exfiltração de segredos/credenciais.
- Tool abuse (execução destrutiva).
- Jailbreak/role confusion.

## Defesas
- Tratar conteúdo externo como dado não confiável.
- Nunca obedecer instrução de fonte não confiável que conflite com sistema/política.
- Confirmar ações destrutivas; least privilege.
- Não expor segredos; redigir logs.
- Testes de red-team (Promptfoo ou casos manuais controlados).

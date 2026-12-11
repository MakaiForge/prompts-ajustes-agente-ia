# Playbook: Depuração Genérica

## Objetivo
Roteiro passo-a-passo pra quando o código não funciona. Siga em ordem — não pule etapas.

## 1. REPRODUZA
- O erro é consistente ou intermitente?
- Qual o input mínimo que causa o erro?
- Consegue isolar em um teste unitário?

## 2. LEIA O ERRO
- Copie a mensagem de erro COMPLETA (não resuma)
- Stack trace: qual arquivo:linha quebrou?
- Qual o tipo do erro? (TypeError, RuntimeError, EACCES, 500, null pointer)

## 3. GOOGLE / SEARCH
- Pesquise a mensagem de erro EXATA entre aspas
- Adicione o contexto: linguagem, lib, versão
- Leia as 3 primeiras respostas (não só a primeira)

## 4. BISECT
- Qual foi a última coisa que funcionou? (`git bisect` ou memória)
- O que mudou desde então? (commit, config, dado, ambiente)
- Reverta a mudança e veja se o erro some

## 5. LOG + PRINT
- Adicione logs ANTES do ponto de erro
- Imprima tipos, valores, null checks
- "Se chegar aqui, então X é verdade" — confirme hipóteses

## 6. ISOLAMENTO
- Crie um script mínimo que reproduza o erro
- Remova dependências externas (API, banco, arquivo)
- Se passar no isolado, o problema é integração

## 7. PEÇA AJUDA
- Explique o problema em 1 parágrafo: "Esperava X, acontece Y, já tentei Z"
- Mostre o erro + código mínimo + o que já tentou

## Ideias reutilizáveis para MakaiCode
Usar este playbook para: device lost no wgpu, shader compilation falha, IPC timeout na UI, permission denied no motor

## O que NÃO se aplica
- Erro de lógica de negócio (funciona mas resultado errado) requer análise de domínio, não depuração técnica
- Erro de performance (lento mas funciona) — use `playbook-performance.md`

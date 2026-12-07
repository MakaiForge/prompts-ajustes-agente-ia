## Objetivo

Documentar padrões de erro comuns em APIs (timeout, conexão, formato de resposta, serialização) para permitir diagnóstico rápido e resolução consistente.

## Conceitos-chave

- **Timeout Error**: Falha por inatividade do servidor remoto — causa, diagnóstico via medição de duração, fix com aumento de timeout ou correção no lado remoto, prevenção com defaults razoáveis (nunca timeout infinito).
- **Connection Refused**: Serviço remoto não está rodando — verificar processo, iniciar serviço, retentar com backoff exponencial.
- **Invalid Response Format**: Serviço remoto alterou a API — validar schema antes de parsear, tratar campos desconhecidos gracefulmente.
- **Serialization Error**: Tipos não serializáveis (channels, funções) em IPC — usar apenas tipos JSON-serializáveis, nunca closures em comunicação entre processos.

## Como funciona

Cada erro segue o modelo de 4 etapas: Causa → Diagnóstico → Fix → Evitar. O fluxo de diagnóstico prioriza inspeção imediata (logs, resposta bruta, verificação de processo) antes de aplicar correções. A etapa de prevenção estabelece regras para evitar recorrência.

## Ideias reutilizáveis para MakaiCode

Aplicar o modelo de 4 etapas (Causa → Diagnóstico → Fix → Evitar) para documentar erros do IPC tRPC entre main e renderer no Electron do MakaiCode, erros de comunicação com o motor C++, e falhas no pipeline de shader compilation. Criar um arquivo `errors/makai-ipc.md` seguindo este mesmo formato.

## O que NÃO se aplica

Documentação de APIs externas que não pertencem ao ecossistema MakaiCode, exemplos de código em linguagens não relacionadas ao projeto (Go, Ruby, etc.), e resolução de problemas de infraestrutura de rede (DNS, firewall, proxy) que fogem do escopo de erros de aplicação.
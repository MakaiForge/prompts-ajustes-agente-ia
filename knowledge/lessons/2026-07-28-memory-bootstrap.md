## Objetivo

Documentar a lição aprendida sobre memória persistente via bootstrap no OpenCode: como garantir que a configuração do agente de memória e conhecimento sobreviva à deleção de arquivos (ex.: formatar o PC).

## Conceitos-chave

- **Bootstrap Config**: Função `bootstrapConfig()` que roda no middleware antes de cada comando do OpenCode; verifica e cria automaticamente arquivos de configuração faltantes em `~/.config/opencode/`.
- **Memória Persistente**: O agente de memória (`agents/memory.md`), configuração do agente (`opencode.json` com `agent.memory`) e arquivos de conhecimento (INDEX.md, selector.md, mod.ts, categorias) são recriados automaticamente se ausentes.
- **Fail-Silent**: O bootstrap nunca lança erros ou interrompe o OpenCode; falhas de criação de arquivos ou chaves existentes são tratadas como no-ops.
- **Preservar Customizações**: O bootstrap apenas adiciona elementos faltantes; nunca sobrescreve configurações personalizadas pelo usuário.

## Como funciona

1. O `bootstrapConfig()` é executado no middleware de cada comando do OpenCode.
2. Verifica se `~/.config/opencode/agents/memory.md` existe — cria se ausente.
3. Verifica se `~/.config/opencode/opencode.json` contém a chave `agent.memory` — adiciona se faltar.
4. Repete para cada arquivo de instrução (`memoria.md`, `regras.md`, etc.) e categoria de conhecimento.
5. O binário do OpenCode contém os dados embutidos, tornando-se a fonte de verdade para bootstrap.
6. O wrapper `~/.local/bin/opencode` registra metadados da sessão em `memoria.md` ao final de cada execução.

## Ideias reutilizáveis para MakaiCode

Aplicar o padrão de bootstrap ao sistema de configuração do MakaiCode Wallpaper Engine — garantir que presets de shader, cache de textures, preferências do usuário e configurações de desktop integration sobrevivam a reinstalações. Implementar um `bootstrapConfig.ts` no módulo principal do MakaiCode Electron que verifique e recrie arquivos de configuração críticos (caminho do motor C++, presets padrão, cache de shaders compilados) na inicialização da aplicação. Usar o mesmo princípio de fail-silent: o bootstrap nunca deve impedir o MakaiCode de rodar se um arquivo de config puder ser recriado.

## O que NÃO se aplica

Sistema de memória de IA/LLM (memória conversacional de agentes de linguagem), sincronização de config entre múltiplos dispositivos, versionamento e rollback de configurações, importação/exportação de presets do MakaiCode, e mecanismos de backup automático em nuvem ou serviços de sincronização de arquivos que não estão embutidos no binário.
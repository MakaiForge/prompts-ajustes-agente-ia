# Clean Code Principles

## Objetivo
Estabelecer práticas de nomenclatura, estruturação e documentação que tornem o código legível, mantível e autodocumentável, reduzindo a necessidade de comentários excessivos.

## Conceitos-chave
- Nomes claros e descritivos: variáveis com significado (`wallpaperPath` não `wp`)
- Funções pequenas: menos de 30 linhas, responsabilidade única, poucos parâmetros (máx 3-4)
- Funções puras: sem efeitos colaterais sempre que possível
- Nomes de booleanos com prefixo descritivo (`isLoaded`, `hasAlpha`, `canRender`)
- Comentários explicam o PORQUÊ, não O QUÊ
- Código que se explica sozinho é melhor que comentários

## Como funciona
1. Nomeie variáveis, funções e módulos de forma que o propósito fique claro na leitura
2. Mantenha funções pequenas e com nível único de abstração
3. Evite abreviações obscuras — use nomes universalmente compreendidos
4. Reserve comentários para contexto que o código não transmite (decisões, limitações, WHY)
5. Use TODO para marcar problemas conhecidos; evite FIXME e HACK

No MakaiCode Wallpaper Engine:
- Shader code: documente as transformações do dialect WE
- Código IPC: documente as mensagens do protocolo
- Mensagens de erro: sejam acionáveis e específicas

## Ideias reutilizáveis para MakaiCode
- Aplicar nomes consistentes em todo o código MakaiCode (ex.: `shader_path` vs `shaderPath`) — decidir convenção e manter
- Funções de transpilação de shaders devem ser pequenas e unit testáveis individualmente
- Erros do pipeline de compile devem sugerir solução no usuário, não apenas descrever o que falhou
- Macros de debug em shader code devem ter comentários explicando o porquê da existência

## O que NÃO se aplica
- Não se aplica a geração automática de código onde o código-fonte não é lido por humanos
- Não se aplica a arquivos de configuração ou schemas declarativos
- Não se aplica quando a performance crítica exige ofuscação ou nomes curtos em hot paths
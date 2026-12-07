# Padrões Arquiteturais

## Objetivo
Definir a estrutura de módulos e responsabilidades do MakaiCode Wallpaper Engine, garantindo separação entre parsing de formato WE, runtime em memória e renderização wgpu/Vulkan.

## Conceitos-chave
- Clean Architecture aplicada em 4 camadas: compat, runtime, renderer, desktop
- Cada módulo tem UMA responsabilidade exclusiva
- Dependências fluem em UMA direção
- IR (runtime) é a fronteira entre compat e renderer
- Efeitos são registrados, não hardcoded no render loop
- Split por responsabilidade funcional: arquivo > 500 linhas é candidato
- Barrel files (`mod.rs`) para exports públicos de cada módulo

## Como funciona
A camada **compat** faz parsing do formato WE (PKG, JSON, preprocessor) sem saber nada sobre rendering. A camada **runtime** mantém o database em memória (textures, materials, pipelines, effect graphs) e serve como IR estável entre compat e renderer. A camada **renderer** implementa FrameGraph, passes, FBO pool e swapchain usando wgpu/Vulkan — sem conhecer o formato WE. A camada **desktop** adapta a integração por ambiente (XFCE, Cinnamon, KDE, GNOME, MATE), configurando window type e input passthrough. Cada módulo expõe sua API pública via barrel file e mantém helpers internos como não-exported top-level declarations.

## Ideias reutilizáveis para MakaiCode
- Sempre que um arquivo ultrapassar 500 linhas, avaliar split por responsabilidade funcional
- A fronteira IR (runtime) deve ser a única dependência entre compat e renderer — nunca importar diretamente do renderer no compat
- Registros de efeitos são preferíveis a hardcoding no render loop
- Barrel files simplificam imports para consumidores e evitam barrel circular
- A diretoria de dependências (compat → runtime → renderer → desktop) nunca deve inverter

## O que NÃO se aplica
- Não se aplica a projetos sem separação parsing/renderer
- Não se aplica a lógica de negócio de aplicações web
- Não se aplica à configuração de build ou tooling
- Não se aplica a detalhes de implementação de shaders ou efeitos específicos
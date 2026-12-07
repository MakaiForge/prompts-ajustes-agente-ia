# MakaiCode Forge — Sistema de Temas (site2)

## Objetivo
Documentar o sistema de temas do MakaiCode Forge — editor web de temas, formato .makaitheme, instalação via protocolo makaicode://, e a arquitetura modular de CSS custom properties do launcher. O site2 (`$HOME/Documentos/z_makai/site2/`) é um aplicativo web (Cloudflare Pages + Workers) para criação, edição e gestão de temas visuais do MakaiCode Forge launcher, fornecendo um editor no navegador, 10+ temas pré-feitos e sistema de instalação via protocolo `makaicode://install-theme`.

## Conceitos-chave
- **`.makaitheme`**: Formato de arquivo de tema — um ZIP contendo CSS custom properties (`:root` vars), imagens de fundo (WebP), screenshots (PNG), e metadados JSON.
- **CSS Custom Properties**: Sistema de temas baseado em variáveis CSS (`--bg-primary`, `--sidebar-bg`, `--accent-color`, etc.) definidas na raiz `:root`.
- **Módulos de tema**: Cada módulo UI (sidebar, games, catalogue, proton, mods, settings, cards, home, downloads) tem suas próprias CSS vars e controles de edição.
- **`makaicode://install-theme?theme=ID`**: Protocolo de deep link registrado pelo launcher para instalar temas diretamente do site.
- **API `/api/themes/[id]/install`**: Endpoint para registrar instalações (contagem de downloads).
- **JSZip**: Biblioteca usada no browser para criar/extrair arquivos `.makaitheme` (ZIP).

## Como funciona

### Estrutura do arquivo .makaitheme
```
theme.makaitheme (ZIP)
├── var/theme.css      ← CSS custom properties (:root { --var: val; })
├── background.webp    ← imagem de fundo do tema
├── screenshot.png     ← thumbnail do tema (16:9)
└── manifest.json      ← metadados (nome, autor, versão, módulos)
```

### Exportação de tema
O editor gera o `.makaitheme` via `App.Export.exportAsFullTheme()`:
1. Extrai todas as CSS vars de `:root` (excluindo `--el-*` e `bg-image`)
2. Adiciona background image, screenshot, CSS customizado
3. Chama callbacks `onExport` dos módulos registrados
4. Empacota tudo em ZIP com JSZip
5. Dispara download do arquivo `.makaitheme`

### Instalação de tema no launcher
```
1. Usuário clica "Instalar" na galeria do site
2. Browser navega para makaicode://install-theme?theme=ID
3. Launcher registered para o protocolo makaicode://
4. Launcher baixa/extrai o .makaitheme do servidor
5. CSS vars são aplicadas no contexto do renderer Electron
6. Contagem de downloads incrementada via PUT /api/themes/[id]/install
```

### Arquitetura modular de módulos
```
App.Modules.register('nome', {
  name: 'Nome Legível',
  defaults: { '--css-var': 'valor' },
  controls: [
    { type: 'section', label: 'Seção', controls: [...] },
    { var: '--css-var', label: 'Rótulo', type: 'color'|'range'|'select'|'file'|'presets' },
  ],
  presets: { 'preset-id': { ... } } | function() { return ...; },
  generate: function(lines, vars, accent) { /* gera CSS */ },
  preview: function(container) { /* renderiza preview */ },
  validator: function(vars) { /* retorna erros */ },
});
```

### Módulos existentes no editor
| Módulo | O que controla |
|---|---|
| `sidebar` | Cor, largura, ícones, hover effects da sidebar |
| `games` | Cards de jogo, grid layout |
| `catalogue` | Busca, filtros, catálogo |
| `proton` | Bubbles de Proton, seleção |
| `mods` | Interface de mods |
| `settings` | Página de configurações |
| `colors` | Paleta de cores global |
| `cards` | Estilo de cards (border, shadow, corner radius) |
| `home` | Página inicial |
| `downloads` | Gerenciador de downloads |
| `wallpaper` | Wallpaper preview area |
| `effects` | Configurações de effects |
| `gamedetails` | Tela de detalhes do jogo |
| `profile` | Perfil de usuário |
| `extras` | Módulo de extras |
| `launcher` | Layout do launcher principal |

### Presets dos temas existentes
Cada tema em `assets/themes/` tem:
- `theme.makaitheme` — arquivo ZIP com CSS vars + assets
- `screenshot.png` — preview do tema

## Ideias reutilizáveis para MakaiCode
- O formato `.makaitheme` (ZIP com CSS vars + assets) é um padrão interessante para distribuição de temas
- O sistema de módulos com `App.Modules.register()` é um pattern de plugin architecture aplicável a qualquer sistema de customização
- O CSS custom properties approach (variáveis na raiz `:root`) permite theming dinâmico sem rebuild
- O protocolo `makaicode://install-theme` é um pattern de deep link que pode ser usado para qualquer tipo de asset (wallpapers, shaders, presets)
- O sistema de presets por módulo permite que temas compartilhem configuração entre módulos

## O que NÃO se aplica
- Renderização wgpu/Vulkan — temas são puramente visuais (CSS), não afetam o pipeline de render
- Game launching — temas não mudam o comportamento de launch de jogos
- Container runtime (MakaiCode Time) — temas são skinning do launcher, não afetam o container
- Shader preprocessing — temas não têm relação com shaders GLSL/WGSL
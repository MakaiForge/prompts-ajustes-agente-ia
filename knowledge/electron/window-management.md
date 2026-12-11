# Electron Window Management

## Objetivo
Gerenciar múltiplos tipos de janelas no Electron para o MakaiCode Wallpaper Engine, cada uma com propósito e configuração específicos.

## Conceitos-chave
- **Main Window**: interface principal da aplicação com `show: true`, tamanho completo, navegação normal.
- **Popup**: janelas secundárias para configurações e diálogos, com `parent` apontando para a main window.
- **Hidden Window**: janela invisível para comunicação IPC de fundo, com `show: false` e `skipTaskbar: true`.
- **Preview Window**: janela transparente e sem frame para preview de wallpaper em cada monitor (390×230).
- `BrowserWindow` — classe principal para criar e configurar janelas.
- `webPreferences` — configurações por janela (preload, contextIsolation).
- Eventos de ciclo de vida: `ready-to-show`, `closed`, `resize`.

## Como funciona
A estratégia usa 4 janelas: (1) Main UI window normal para o usuário interagir, (2) Tray icon system com janela minimalista, (3) Preview windows transparentes e frameless para cada display (390×230), (4) Hidden IPC window invisível para comunicação bidirecional com o binary Rust. Cada preview usa `transparent: true`, `frame: false`, `alwaysOnTop: true`, `skipTaskbar: true` e `webPreferences` com `contextIsolation: true`. O ciclo de vida gerencia `ready-to-show` para exibir, `closed` para limpar listeners e `resize` para forwarded ao Rust.

## Ideias reutilizáveis para MakaiCode
- Preview windows com dimensões fixas (390×230) por monitor, posicionadas sobre cada display.
- Hidden window dedicada para comunicação com o binary Rust (pipe IPC ou shared memory).
- Janelas transparentes sem frame para renderizar wallpapers em tempo real.
- Tray icon como interface minimalista — toggle entre esconder e mostrar a main window.
- Forward de eventos de resize para o Rust atualizar resolução de renderização.

## O que NÃO se aplica
- Aplicações com única janela sem necessidade de preview ou comunicação background.
- Aplicações mobile onde não existe conceito de múltiplas janelas nativas.
- Apps sem integração com sistema de displays múltiplos.
# Observer Pattern

## Objetivo
Explicar o padrao Observer e como ele é aplicado no MakaiCode engine para notificação de eventos entre o renderer e outros subsistemas, permitindo desacoplamento entre produtores e consumidores de eventos.

## Conceitos-chave
- **Observer**: trait com método `update` que é chamado quando o estado do subject muda
- **EventBus**: subject que mantém lista de subscribers e notifica todos quando um evento ocorre
- **One-to-many**: um evento pode ter múltiplos listeners sem que o publisher conheça os detalhes de cada um
- **Thread safety**: uso de `Arc<RwLock<Vec<Box<dyn Observer>>>>` para compartilhamento seguro entre threads no Rust

## Como funciona
1. Definir a trait `Observer` com método `update(&self, event: &Event)`
2. Implementar `EventBus` com `subscribe` (adiciona observer) e `notify` (itera e chama update em cada um)
3. Cada subsystem que precisa reagir a eventos implementa `Observer`
4. No bootstrap do MakaiCode, todos os observers são registrados no EventBus
5. Eventos disponíveis: `MonitorConnected`, `MonitorDisconnected`, `WallpaperChanged`, `SettingsUpdated`, `DeviceLost`, `DeviceRestored`
6. Quando um evento ocorre, `EventBus::notify` é chamado e todos os observers registrados são notificados

## Ideias reutilizáveis para MakaiCode
- O padrão Observer conecta os 4 módulos definidos no ADR-003 — o renderer notifica o desktop sobre `DeviceLost`, o runtime notifica o renderer sobre `WallpaperChanged`
- Adicionar um novo evento não requer alterar o publisher — basta implementar `Observer` para o novo subsystem
- Ideal para o sistema de hotplug de monitores: quando um monitor é conectado/desconectado, todos os subscribers relevantes são notificados automaticamente
- Padrão aplicável também ao módulo Electron UI: quando o renderer envia eventos via IPC, o processo UI pode agir como observer

## O que NÃO se aplica
- Não se aplica a comunicação síncrona de retorno (para isso usar callbacks diretos ou channels do Rust)
- Não se aplica a eventos internos de uma única função (escopo local não precisa de EventBus)
- Não se aplica a padrões pub/sub com broker externo (o MakaiCode usa in-process EventBus, não um message broker)
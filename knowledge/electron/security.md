# Electron Security

## Objetivo
Proteger a aplicação Electron contra vulnerabilidades comuns seguindo as práticas recomendadas para o MakaiCode Wallpaper Engine.

## Conceitos-chave
- `contextIsolation` — isola o renderer do contexto Node.js (true por padrão no Electron 39+)
- `nodeIntegration` — desabilitado por padrão, impede acesso direto a módulos Node no renderer
- `sandbox` — restringe o renderer ainda mais, similar a um site cross-origin
- `contentSecurityPolicy` (CSP) — headers que restringem de onde scripts e recursos podem ser carregados
- `contextBridge` — única forma segura de expor APIs do Main ao Renderer
- APIs perigosas — `require`, `process.env`, `fs`, `child_process`, `remote` (deprecated)
- Validação de entrada — todo dado do renderer deve ser validado antes de passar ao Main

## Como funciona
Configurar `webPreferences` do `BrowserWindow` com `contextIsolation: true`, `nodeIntegration: false` e `sandbox: true`. No preload, usar `contextBridge.exposeInMainWorld` para expor apenas funções específicas e tipadas, nunca módulos brutos. Definir CSP meta tag no HTML: `default-src 'self'; script-src 'self'`. Implementar checklist de segurança: verificar contextIsolation habilitado, nodeIntegration desabilitado, sandbox ativo, preload com exposição mínima, sem `eval()` ou `new Function()`, CSP configurado e HTTPS para conteúdo remoto.

## Ideias reutilizáveis para MakaiCode
- Sempre usar `contextBridge` com allowlist explícito de métodos — nunca expor objetos genéricos.
- Validar todos os dados do renderer com Zod antes de processar no Main.
- Aplicar CSP restritivo em preview windows transparentes (menos superfície de ataque).
- Nunca usar `remote` module — migrar todas as chamadas para `contextBridge` + `ipcRenderer`.
- Verificar integridade de assets carregados (hashes) antes de usar no renderer.

## O que NÃO se aplica
- Aplicações sem `contextIsolation` habilitado.
- Ambientes desktop não-Electron (apps nativos, web-only).
- Cenários onde `nodeIntegration` é intencionalmente verdadeiro (antigo padrão Electron, não recomendado).
# Security — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Proteger o usuário e o sistema contra ataques via aplicação Electron. Cada canal IPC, cada página web carregada, cada script executado é uma superfície de ataque. No MakaiCode, wallpapers são código não-confiável (shaders, scripts, web pages).

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| contextBridge + preload | Isolamento total, sem nodeIntegration | Complexidade de comunicação | Sempre (padrão Electron seguro) |
| Sandbox ativado | Chromium sandbox contra o SO | Performance leve, compatibilidade | Sempre (main process + renderer) |
| GPU desabilitado | Segurança contra GPU exploits | UI lenta, sem aceleração | Nunca (exceto VMs sem GPU) |
| `no-sandbox` | Evita problemas de permissão em containers | Sem proteção contra exploits | Nunca (usar `--no-sandbox` só em CI) |
| Content-Security-Policy | Restringe scripts, XSS, inline code | Pode quebrar funcionalidades legítimas | Sempre no renderer |

**Ver**: `knowledge/electron/security.md`, `knowledge/electron/preload.md`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `electron/` — porque a segurança do Electron depende de contextIsolation e sandbox
- `nodejs/` — porque o main process Node.js tem acesso ao sistema
- `python/` — porque scripts Python chamados via subprocess podem ser vetor de ataque
- `runtime/` — porque o sandbox do runtime (bubblewrap) complementa o do Electron
- `reason/electron.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: `no-sandbox` + `disable-gpu` + `nodeIntegration: true`
**Sintoma**: "Meu app Electron é inseguro por padrão"
**Causa**: Configs copiadas de exemplos antigos (pré-2019)
**Solução**: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`

**Anti-padrão**: IPC sem validação
**Sintoma**: Renderer envia `mainWindow.loadURL(userInput)` sem sanitizar
**Causa**: Confiar que o renderer nunca será comprometido
**Solução**: Validar TODOS os inputs no main process com Zod/schema

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] `contextIsolation: true` em todas as BrowserWindows?
- [ ] `nodeIntegration: false`?
- [ ] `sandbox: true`?
- [ ] Todo input de IPC é validado no receptor?
- [ ] `Content-Security-Policy` está definida no HTML?

# Playbook: Revisão de Segurança

## Objetivo
Checklist de segurança pré-deploy. Não é pentest — é verificação de erros comuns que viram vulnerabilidade.

## 1. DEPENDÊNCIAS
- `npm audit` / `cargo audit` — há vulnerabilidades conhecidas?
- Todas as libs têm versão fixa? (sem `^` ou `~` em produção)
- Alguma lib não mantida há >1 ano?

## 2. AUTENTICAÇÃO
- Senhas/chaves no código? (`grep -r "api_key\|password\|secret" src/`)
- `.env` no `.gitignore`?
- Token de curta duração? (JWT com expiração)

## 3. INPUT
- `shell` ou `exec` com input do usuário? → Command injection
- `eval()` ou `Function()` no código? → Code injection
- Path traversal? (`path.join(base, userInput)` sem validar `../`)

## 4. IPC / COMUNICAÇÃO
- `contextBridge.exposeInMainWorld` expõe funções perigosas? (shell, fs)
- `ipcMain.handle` valida o sender? (event.senderFrame.url)
- `webContents` aberto para site externo? (XSS)

## 5. ARMAZENAMENTO
- `electron-store` sem criptografia para dados sensíveis?
- Cache local contém tokens? Expira?
- Logs contêm dados pessoais? (nunca loggar `password` ou `token`)

## 6. CONFIGURAÇÃO
- `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`?
- CSP header configurado? (`Content-Security-Policy`)
- `disable-gpu` removido? (segurança ≠ performance)

## Ideias reutilizáveis para MakaiCode
- Verificar `grep -r "disable-gpu" main/` no MakaiCode UI
- Confirmar `contextIsolation: true` no BrowserWindow
- `cargo audit` no motor Rust antes de release
- `npm audit` na UI Electron

## O que NÃO se aplica
- Segurança de rede (firewall, TLS) é responsabilidade da infraestrutura
- Pentest completo requer ferramentas especializadas (Burp, OWASP ZAP)
- Criptografia customizada é quase sempre pior que libs padrão (bcrypt, argon2)

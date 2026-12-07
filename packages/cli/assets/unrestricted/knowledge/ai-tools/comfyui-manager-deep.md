# ComfyUI Manager — Deep Dive

## Objetivo
Documentar o sistema de gerenciamento do ComfyUI: como o manager instala custom nodes, baixa modelos, gerencia snapshots, e a arquitetura interna de gerenciamento embutida no ComfyUI-core (0.28.0). Baseado no `ComfyUI-master` e no pacote externo `comfyui_manager==4.2.2`.

## Conceitos-chave
- **Manager externo** (`comfyui_manager`): pacote pip ativado via `--enable-manager`, injeta middleware e endpoints `/manager/*`
- **Manager interno** (core): 7 gerentes embutidos no `PromptServer` (UserManager, ModelFileManager, CustomNodeManager, SubgraphManager, NodeReplaceManager, FrontendManager, AppSettings)
- **Registry**: JSON hospedado no GitHub listando custom nodes com URL, autor, versão, modelos necessários
- **Snapshot**: arquivo `snapshot.json` que congela estado de todos custom nodes (repo + commit) para reproducibilidade
- **Prestartup script**: `prestartup_script.py` executado antes do carregamento do nó (medido e logado)
- **EXTENSION_WEB_DIRS**: mapeamento `nome_modulo → caminho_web` para injetar JS/React no frontend
- **Security layers**: path traversal prevention, dangerous content types, XSS hardening, CSP, System User prefix `__`
- **Frontend como pacote pip**: `comfyui-frontend-package==1.47.10`, gerenciado pelo FrontendManager
- **Feature flags**: negociadas via WebSocket entre frontend e backend (CLI `--feature-flag KEY=VALUE`)
- **Assets system**: scan de modelos com hashing blake3, seededor em background, DB SQLite

## Como funciona

### Arquitetura do PromptServer (server.py)
```
PromptServer
├── UserManager          (app/user_manager.py) — multi-user, settings
├── ModelFileManager     (app/model_manager.py) — lista + previews
├── CustomNodeManager    (app/custom_node_manager.py) — i18n, workflows
├── SubgraphManager      (app/subgraph_manager.py) — blueprints JSON
├── NodeReplaceManager   (app/node_replace_manager.py) — substituição de nós
├── FrontendManager      (app/frontend_management.py) — versões do frontend
├── AppSettings          (app/app_settings.py) — CRUD de settings
└── ComfyUI-Manager (externo) — middleware injetado via import
```

### Instalação de custom nodes (manager externo)
```
Manager descobre nó → Git clone (ou zip) → extrai em custom_nodes/ →
executa prestartup_script (se existir) → pip install requirements →
reinicia nós → registra no registry interno
```

### Descoberta de nós
- **Registry JSON**: lista curada no GitHub com nome, URL, descrição, autor, modelos
- **GitHub search**: busca por topic `comfyui` ou `comfyui-custom-node`
- **CivitAI API**: fonte adicional para modelos
- **Subgraphs**: arquivos JSON em `custom_nodes/*/subgraphs/` e `blueprints/`

### Download de modelos
Manager externo tem aba "Download Models" que:
1. Consulta registry por modelos disponíveis
2. Baixa via `requests` (HTTP)
3. Coloca no diretório correto (`models/checkpoints/`, `models/loras/`, etc.)
4. Usa CivitAI como fonte adicional

### Sistema de Snapshots
- `snapshot.json` lista todos custom_nodes com repo + commit
- `--download-from-snapshot` reconstrói ambiente exato
- Usado para reproducibilidade e troubleshooting

### Segurança (core, 5 mecanismos)
| Mecanismo | Arquivo | Descrição |
|-----------|---------|-----------|
| Path traversal | `folder_paths.py:is_within_directory()` | `os.path.realpath()` resolve `../` |
| Content-type bloqueado | `folder_paths.py:DANGEROUS_CONTENT_TYPES` | HTML, JS, CSS, SVG, XML (+ `*+xml`) |
| Forced download | `server.py:view_image()` | Conteúdo perigoso → `octet-stream` + attachment |
| System User prefix | `folder_paths.py:SYSTEM_USER_PREFIX` | `__` bloqueia acesso HTTP |
| CSP restritivo | `server.py:create_block_external_middleware()` | Com `--disable-api-nodes` |
| Tests | `tests-unit/security_test/` | GHSA-779p, SVG, Content-Type bypass |

### Integração com a UI
- Frontend em React via `comfyui-frontend-package`
- Botão "Manager" aparece se `--enable-manager` ativo
- Custom nodes injetam JS via `EXTENSION_WEB_DIRS` + `pyproject.toml` seção `[tool.comfy.web]`
- Feature flags negociadas via WebSocket (primeiro frame)

### CLI relevante
```
--enable-manager              Ativa gerenciador
--disable-manager-ui          Desabilita UI (mantém instalações agendadas)
--front-end-version           Seleciona versão do frontend (repo@version)
--multi-user                  Modo multi-usuário
--disable-all-custom-nodes    Desabilita todos custom nodes
--whitelist-custom-nodes      Lista de nós permitidos
--comfy-api-base              URL base da API Comfy (default api.comfy.org)
--enable-assets               Sistema de assets (scan + DB)
--quick-test-for-ci           Exit após carregar (para CI/CD)
```

### Padrões de código notáveis
1. **Idempotência no NodeReplaceManager**: registros duplicados ignorados (reload seguro)
2. **Cache de file list** (`folder_paths.py:CacheHelper`): invalida por mtime do diretório
3. **Normalização de Content-Type**: split `;` → strip → lower → detecta `+xml`/`/xml`
4. **Atomic writes** (`user_manager.py`): temp file + `os.replace()`
5. **Prestartup timing** (`main.py`): mede e loga tempo de cada script, ordenado do mais lento
6. **Hashing com checkpoint** (`assets/scanner.py`): blake3 interrompível e retomável

## Ideias reutilizáveis para MakaiCode

### Para o motor C++ (MakaiCode Wallpaper Engine)
- **Prestartup pattern**: scripts executados antes do carregamento principal, com medição de tempo e log ordenado — útil para plugins de wallpaper que precisam de init antes do render loop
- **Atomic writes** (`temp file + os.replace()`): usar `std::rename()` no salvamento de configurações do wallpaper pra evitar corrupção
- **System User prefix `__`**: mesma ideia poderia proteger diretórios internos do motor de acesso por scripts de wallpaper maliciosos
- **Feature flags negociadas**: protocolo entre Electron UI e motor C++ poderia usar flags negociadas na conexão inicial (similar ao WebSocket handshake)

### Para a UI Electron
- **Asset scanning com hashing**: o `ModelFileManager` + asset seeder do ComfyUI é análogo ao que a UI precisa para escanear wallpapers instalados — usar hashing com checkpoint (interrompível e retomável) é melhor que scan linear
- **Registry de wallpapers**: modelo similar ao registry JSON do ComfyUI Manager para o Workshop — lista curada com URL, preview, autor, versão
- **Snapshot de ambiente**: útil para debugging — congelar estado dos wallpapers ativos para reproduzir bugs

### Para AI Image Gen
- **Pipeline de download de modelos**: o pattern de registry → requests → diretório correto serve pra qualquer ferramenta que precisa baixar checkpoints/LoRAs

## O que NÃO se aplica
- **Instalação de custom nodes via git clone**: não se aplica ao MakaiCode (motor C++ não tem sistema de plugins dinâmicos no mesmo sentido)
- **Gerência de frontend como pacote pip**: específico do ecossistema ComfyUI (React via pacote pip)
- **Multi-user do ComfyUI**: MakaiCode é single-user (wallpaper engine roda por sessão de usuário)
- **SubgraphManager/NodeReplaceManager**: mecânica de substituição de nós do ComfyUI não tem paralelo no motor de wallpapers
- **CivitAI API integration**: específico para modelos SD, não se aplica a wallpapers
- **WebSocket para comunicação bidirecional**: MakaiCode usa `child_process.spawn` + CLI args, não WebSocket

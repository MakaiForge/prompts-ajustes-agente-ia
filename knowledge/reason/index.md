# Índice Remissivo de Raciocínio

## Objetivo
Orquestrador central do sistema de raciocínio. Dado um SINAL (problema, sintoma, pergunta), aponta para a categoria relevante e o arquivo de raciocínio correspondente.

## Como Usar
1. Identifique o SINAL na coluna da esquerda
2. Siga para a categoria indicada
3. Leia o arquivo `.reason.md` correspondente
4. Os `.reason.md` referenciam os arquivos factuais (`.md`) da categoria

---

## Índice de Problemas → Categorias

### 🔧 Infraestrutura e Sistema

| Sinal / Pergunta | Categoria | Arquivo de Raciocínio |
|---|---|---|
| "App está lento, UI trava" | `electron/` | `reason/electron.reason.md` |
| "Processo filho não morre direito" | `electron/`, `linux/` | `reason/electron.reason.md`, `reason/linux.reason.md` |
| "Não sei como sandboxar isso" | `security/`, `runtime/` | `reason/security.reason.md`, `reason/runtime.reason.md` |
| "Qual DE suporta layer-shell?" | `linux/` | `reason/linux.reason.md` |
| "Como rodar Windows no Linux?" | `runtime/` | `reason/runtime.reason.md` |
| "GPU não aparece / driver falhou" | `runtime/`, `linux/` | `reason/runtime.reason.md` |

### 🐍 Python

| Sinal / Pergunta | Categoria | Arquivo de Raciocínio |
|---|---|---|
| "Devo usar context manager ou try/finally?" | `python/` | `reason/python.reason.md` |
| "Meu script morre sem mensagem de erro" | `python/`, `errors/` | `reason/python.reason.md` |
| "Qual a forma certa de chamar C++ do Python?" | `python/` | `reason/python.reason.md` |
| "Como distribuir isso sem Python instalado?" | `python/` | `reason/python.reason.md` |
| "Performance lenta no loop de build" | `python/` | `reason/python.reason.md` |

### 🏗️ Arquitetura e Design

| Sinal / Pergunta | Categoria | Arquivo de Raciocínio |
|---|---|---|
| "Meu código tá muito acoplado, difícil de testar" | `architecture/` | `reason/architecture.reason.md` |
| "Devo usar classe ou função?" | `design-patterns/` | `reason/design-patterns.reason.md` |
| "Módulo A importa módulo B que importa A" | `architecture/` | `reason/architecture.reason.md` |
| "Preciso decidir entre X e Y" | `decisions/` | `reason/decisions.reason.md` |

### 🖼️ MakaiCode Wallpaper Engine

| Sinal / Pergunta | Categoria | Arquivo de Raciocínio |
|---|---|---|
| "Shader não compila no runtime" | `makaicode/`, `wallpaper-engine/` | `reason/makaicode.reason.md` |
| "Wallpaper não aparece no monitor correto" | `wallpaper-engine/` | `reason/wallpaper-engine.reason.md` |
| "Como modularizar esse módulo?" | `makaicode/`, `code-quality/` | `reason/makaicode.reason.md` |
| "Performance baixa no render" | `wallpaper-engine/` | `reason/wallpaper-engine.reason.md` |
| "Memory leak no cache de texturas" | `wallpaper-engine/` | `reason/wallpaper-engine.reason.md` |

### 🧪 Qualidade e Testes

| Sinal / Pergunta | Categoria | Arquivo de Raciocínio |
|---|---|---|
| "Esse código é seguro?" | `security/` | `reason/security.reason.md` |
| "Como sei que isso funciona?" | `testing/` | `reason/testing.reason.md` |
| "Muito código duplicado" | `code-quality/` | `reason/code-quality.reason.md` |
| "Erro estranho, não sei por onde começar" | `errors/` | `reason/errors.reason.md` |

### 🌐 Web e API

| Sinal / Pergunta | Categoria | Arquivo de Raciocínio |
|---|---|---|
| "API REST ou tRPC?" | `api/` | `reason/api.reason.md` |
| "Componente React muito grande" | `react/`, `js-ts/` | `reason/react.reason.md` |
| "CSS vazando, difícil de manter" | `css/` | `reason/css.reason.md` |

### 🤖 IA e SD WebUI

| Sinal / Pergunta | Categoria | Arquivo de Raciocínio |
|---|---|---|
| "Forge vs A1111 vs Comfy?" | `sd-webui/` | `reason/sd-webui.reason.md` |
| "Qual modelo base escolher?" | `ai-image-gen/`, `stable-models/` | `reason/ai-image-gen.reason.md` |
| "Prompt não gera o que quero" | `ai-image-gen/` | `reason/ai-image-gen.reason.md` |

### 📁 Projetos e Versionamento

| Sinal / Pergunta | Categoria | Arquivo de Raciocínio |
|---|---|---|
| "Como estruturar esse projeto?" | `projects/` | `reason/projects.reason.md` |
| "Commit message ideal?" | `git/` | `reason/git.reason.md` |
| "Já errei isso antes..." | `lessons/` | `reason/lessons.reason.md` |

---

## Ciclo de Raciocínio Padrão

Quando enfrentar um problema, siga este ciclo:

```
1. IDENTIFIQUE O SINAL
   → O que está errado? O que eu quero decidir?
   → Busque no índice acima

2. CARREGUE O .reason.md DA CATEGORIA
   → Leia as 5 seções do template
   → Preste atenção em "Anti-padrão" (seção 4)

3. SIGA AS CONEXÕES
   → Seção 3 aponta para outras categorias
   → Carregue os .md factuais referenciados

4. APLIQUE O CHECKLIST
   → Seção 5 do template: verifique a implementação

5. REGISTRE O RESULTADO
   → Se aprendeu algo novo, registre em lessons/
   → Se decidiu algo, registre em decisions/
```

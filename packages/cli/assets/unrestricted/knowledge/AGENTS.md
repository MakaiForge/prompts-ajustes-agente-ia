# Knowledge Base — Agent Guide

## Where Knowledge Files Live

All knowledge files live here:

```
runtime/config/makai_coder/knowledge/
```

This is the ONLY place you should edit knowledge files.

## Directory Structure (3-Layer Architecture)

When adding new knowledge, follow this 3-layer architecture:

### Layer 1 — `references/` (Knowledge organized by domain)
```
references/
    python/
    runtime/
    ai-image-gen/
    ai-tools/
    stable-models/
    sd-webui/
    ... each domain as its own subfolder with .md files
```
This is where existing categories live. Each file is a self-contained piece of knowledge for a specific domain.

### Layer 2 — `projects/` (Your own projects)
```
projects/
    makaicode/
        makai-build.md
        makai-pipeline.md
        makai-effect-graph.md
    ui-electron/
        ui-architecture.md
        ui-routes.md
    opencode/
        opencode-agent.md
        opencode-knowledge.md
```
Each project folder has a `project-index.md` that acts like a book's table of contents: a short summary of what the project is and which reference files it uses.

### Layer 3 — `ai-workflows/` (Step-by-step instructions)
```
ai-workflows/
    character-sheet.md
    prompt-template.md
    controlnet.md
    ip-adapter.md
    instantid.md
    pulid.md
    lora-training.md
    prompt-engineering.md
```
Workflows are "recipes" — ordered instructions that combine multiple reference files to accomplish a specific task (e.g., "create a consistent character").

## Project Index — The Book's Table of Contents

Every project folder in `projects/` MUST have a `project-index.md`. This is like a book index — a short summary of what the project is, what it does, and which documents to consult.

Example `projects/makaicode/project-index.md`:

```markdown
# MakaiCode Wallpaper Engine

## What it is
Rust + wgpu wallpaper engine with modular architecture.

## Architecture
4 modules: compat/, runtime/, renderer/, desktop/

## Reference Documents
- `runtime/steam-runtime.md` — Steam Runtime context
- `ai-image-gen/models.md` — checkpoint models used
- `ai-workflows/character-sheet.md` — character creation workflow
```

When an agent needs to answer a question about MakaiCode, it reads `project-index.md` first to know which documents to load.

## Index — Master Summary of All Knowledge

The `INDEX.md` file at the root of `knowledge/` serves as the master index (like a library catalog). Each category is listed with a table of files and one-line descriptions. When adding a new category, add its section to `INDEX.md`.

## Build → Binary → Config Pipeline

1. **Edit** files in `src/knowledge/` (this directory)
2. **Run** `bun run build` from `packages/opencode/` — the build script (`script/build.ts`) automatically collects all files from `src/knowledge/` and embeds them in the binary
3. **Distribute** the binary (`dist/opencode*/bin/opencode`) — knowledge files travel with it
4. **User runs binary** → `bootstrapKnowledge()` in `src/index.ts` copies embedded knowledge to `~/.config/opencode/knowledge/`
5. **Format PC** → user still has binary → runs it → bootstrap recreates `~/.config/opencode/knowledge/` from the binary

## Key Files Modified

When adding a new category or folder in the knowledge base, you MUST update these files:

| File | What to update |
|---|---|
| `mod.ts` | Add new category name to `CATEGORIES` array |
| `INDEX.md` | Add section with file table for the new category or folder |
| `selector.md` | Add task-based selection rule for the new category |
| `AGENTS.md` | Update this guide if the structure changes |

## Canonical Format

Every `.md` file must follow this structure:

```markdown
# Title

## Objetivo
Brief description of what this file covers.

## Conceitos-chave
Key concepts (bullet list).

## Como funciona
How to use them in practice. Include code examples where relevant.

## Ideias reutilizáveis para MakaiCode
Reusable ideas specific to the MakaiCode project.

## O que NÃO se aplica
What this knowledge does NOT apply to — exclusions and boundaries.
```

## Language

All knowledge files must be written in **Português Brasileiro** (PT-BR).

## DO NOT Edit

- `~/.config/opencode/knowledge/` directly — those are config files, not source
- Any file outside `src/knowledge/` unless explicitly instructed
- The binary itself — always rebuild from source after changes
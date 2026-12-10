# Build e distribuicao (resumo)

## Preflight (antes de empacotar)
```bash
bun script/preflight.ts            # local: manifest, assets, tools, 2api
bun script/preflight.ts --network  # + upstream OpenCode e aviso de compatibilidade
```
Sai 1 se houver problema critico. Gera `docs/agents/PREFLIGHT.md`.

## Alvos de build
`packages/cli/script/build.ts` define os alvos: Linux (x64/arm64, glibc e musl, com/sem avx2),
macOS (arm64/x64), Windows (arm64/x64). A maioria dos pacotes nativos e por plataforma+libc,
entao o binario por alvo ja carrega so o que aquele sistema precisa.

## Componentes entregues (packages/cli/assets/manifest.json)
- Embutidos no binario: unrestricted (agents/commands/plugins/knowledge), opencode-defaults
  (agents/commands/skills/scripts/glossaries/themes), scripts, opencode2api, extras (MCPs).
- Baixado: ffmpeg - agora PINADO (release fixa + sha256), nunca "latest".

## Nomes
- Produto/binario: Makai. Config global: ~/.config/makai em `makai.json`.
- `opencode.json` continua aceito (compatibilidade) e e reescrito se for o unico existente.

## Regras
- Nada de URL "latest": preflight falha. Pin release + sha256.
- 2API e critico: se faltar, nao empacota.
- 2 fase de verificacao: upstream OpenCode (base do fork) precisa ser revisado a cada release.

# Relatório de auditoria de entrega (2026-12-07)

## Problema relatado
Skills/knowledge estavam em locais fixos da máquina do operador (~/.config/...), então não acompanhariam o fork quando portado para outro PC (irmão, outro usuário, Windows/Linux/Fedora/Arch).

## Causa raiz
Local de entrega errado (decisão errada, repetida):
- skill em ~/.config/opencode/skills/ e depois .opencode/skills/ (não entregues pelo manifesto)
- knowledge em ~/.config/makai/knowledge/ (runtime gerado no boot, não fonte)

## Fonte da verdade (verificada)
packages/cli/src/bootstrap.ts: o boot extrai assets embutidos e instala a partir de assets/manifest.json.
- `opencode-defaults` (config-pack) -> skills/agents/commands/...
- `unrestricted` (agent-pack) -> knowledge/

## Correções aplicadas
- Skill `vtuber-avatar` movida para `packages/cli/assets/opencode-defaults/skills/vtuber-avatar/SKILL.md`.
- `tool-usage.md` em `packages/cli/assets/unrestricted/knowledge/protocols/` (+ INDEX).
- Lição permanente: `packages/cli/assets/unrestricted/knowledge/makai/delivery-locations.md` (+ INDEX).
- Removida a cópia de .opencode/skills que não é entregue.

## Auditoria das tools nativas
- Tools registradas em plugin/internal.ts: 56.
- Tool duplicada (mesmo nome): nenhuma.
- Todas as tools novas (lotes 1-5, yaml, avatar/VTuber) têm Plugin registrado: sim.
- `bunx tsc --noEmit` (core): limpo.
- `bun test src/tool/plugin/ src/plugin/`: 157 pass / 0 fail (38 arquivos).

## Portabilidade (Windows/Linux/distros)
- Tools são JS puro empacotado no binário: sem dependência de SO, exceto APIs do Node/Bun disponíveis em Linux e Windows (fs, path, crypto, net, dns, zlib) e `Bun.inflateSync/crc32` (archive) que existem nas builds suportadas.
- Sem caminho absoluto hardcoded nas tools (usam node:path a partir do input do usuário).
- Skills/agents/knowledge vão via assets portáveis (paths simbólicos MAKAICODE_*).

## Pendência aberta (decisão do operador)
- Manifesto offline / pinagem: downloads do boot usam URLs do manifesto (com sha256 quando definido). Para garantir "daqui a meses" que o repo do upstream não mudou, o caminho é embutir/vender os componentes no pacote. Precisa decidir quais componentes baixam hoje (ver manifest.json -> "ffmpeg" tem url? demais são embutidos).

## Regra para não repetir
Qualquer artefato que deva chegar ao usuário vai para packages/cli/assets/** (skills em opencode-defaults/skills, knowledge em unrestricted/knowledge) e é verificado contra assets/manifest.json. Nunca em pasta pessoal nem no runtime gerado.

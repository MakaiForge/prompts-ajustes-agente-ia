# Onde entregar skills/agents/knowledge (não errar de novo)

## Regra
Tudo que precisa chegar ao PC do usuário (qualquer OS: Linux, Windows, Fedora, Arch...) tem que estar no
lugar que o boot INSTALA, nunca em pasta pessoal nem num diretório que o manifesto não entrega.

## Mapa real de entrega (verificado em packages/cli/src/bootstrap.ts + assets/manifest.json)
- Boot extrai assets embutidos (virtual:makai-bootstrap-assets) e lê assets/manifest.json.
- Componente "opencode-defaults" (config-pack) instala:
  - packages/cli/assets/opencode-defaults/skills/   -> SKILLS do usuário
  - packages/cli/assets/opencode-defaults/agents/   -> AGENTS
  - packages/cli/assets/opencode-defaults/commands/ -> COMMANDS
  - ...glossaries, themes, scripts
- Componente "unrestricted" (agent-pack) instala:
  - packages/cli/assets/unrestricted/knowledge/  -> KNOWLEDGE
  - packages/cli/assets/unrestricted/agents|commands|plugins/
- O runtime instalado fica em ~/.local/share/makai (dados) e ~/.config/makai (config) e é GERADO no boot.

## NUNCA
- Salvar skill em ~/.config/opencode/skills/ (só daquela máquina).
- Salvar knowledge só em ~/.config/makai/knowledge/ (é gerado; some no reinstall e não viaja).
- Editar runtime/config ou o que o boot gera à mão.
- Colocar em .opencode/skills/ esperando que o usuário receba (isso é config do próprio repo, não é entregue pelo manifesto).
- Hardcodar caminho absoluto (/home/cas/...) em qualquer coisa entregue.

## SEMPRE
- Skill -> packages/cli/assets/opencode-defaults/skills/<nome>/SKILL.md
- Knowledge -> packages/cli/assets/unrestricted/knowledge/<categoria>/<arquivo>.md (+ índice no INDEX.md)
- Agent -> packages/cli/assets/opencode-defaults/agents/ ou unrestricted/agents/
- Tool nativa -> código em packages/core/src/tool/plugin/ + registro em packages/core/src/plugin/internal.ts (vai no binário, então vale pra todos)
- Paths simbólicos/portáveis (MAKAICODE_DATA_DIR etc.), nunca link fixo de uma máquina.
- Verificar: rodar o boot ou conferir assets/manifest.json cobre o que você entregou.


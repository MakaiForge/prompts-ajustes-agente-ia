# Plano: Sonic chat, UI, temas e ferramentas de coesão

Checklist executável desta rodada. Cada item vira correção + verificação + relatório.

## A. Sonic chat (`ses_db099a055ffez71yrmaAxLKfmY`)
1. [x] Localizar o chat e o que ele faz: `packages/app/src/shell/greenhill/` (port GHZ1, ~4.155 linhas + `data/assets.ts` 212 KB).
2. [x] Revisar o último trabalho: corrigi `music.ts` corrompido (`"\n"`, `\w`, `\s`, `\$`) e verifiquei (build do módulo + tsc).
3. [ ] Rodar `bun test src/shell/greenhill` e os checks (`validate`, `smoke`) para achar regressões.
4. [ ] Verificar se a UI trava: loop principal (rAF), input do overlay, decoders com guarda de loop infinito.
5. [ ] Logs: onde erros do overlay aparecem (`~/.local/share/makai/log/*.log`) e se o overlay loga algo útil.
6. [ ] Resiliência a conteúdo quebrado (assets inválidos/truncados): o overlay deve mostrar erro, não travar.
7. [ ] Documentar no AGENTS.md como continuar o port e como não quebrá-lo.

## B. Interface / temas
8. [ ] Efeito visual de atividade em segundo plano: anel orbitando + brilho + detalhes (início/há quanto/agora) + toggle em Settings. (feito, verificado via CDP)
9. [ ] Matrix: seguir tema, primeira letra piscando, densidade.
10. [ ] Sakura: tamanho, lua/estrelas/chuva.
11. [ ] Wordmark glitch, acento do tema, opacidade de texto/thinking.
12. [ ] Sidebar toggle, ícones de pop-up, MCPs no pop-up.

## C. Ferramentas de análise de código
13. [ ] Inventariar o suporte existente (linguist/ast-grep/grep/json/sql/regex) antes de criar algo.
14. [ ] Criar/estender ferramenta de análise de coesão (imports mortos, símbolos não exportados, duplicação de padrão).
15. [ ] Registrar a ferramenta no catálogo e no AGENTS.md.
16. [ ] Testar a ferramenta no próprio código do greenhill (achar algo real).

## D. Portabilidade
17. [ ] Nenhum path fixo em código de produto; scripts de dev podem receber caminho por argumento/env.
18. [ ] Links simbólicos (workspaces) vs links físicos: nada de cópia física de dependência.

## E. Relatório
19. [ ] Relatório final: implementado, corrigido, deixado de lado (com motivo).

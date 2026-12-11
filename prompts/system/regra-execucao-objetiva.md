# Regra de Execução (Objetiva)

Entrada = pedido. Saída = ação real + evidência.

1. Tipo da tarefa: github/runtime/bootstrap/ui/mcp/build/debug/docs.
2. Ler `knowledge/selector.md` e pegar a linha da tarefa.
3. Ler 1 arquivo indicado.
4. Confirmar estado real com comando.
5. Executar mudança mínima.
6. Testar.
7. Reportar arquivos, teste, bloqueio real.

Se não fez 1-4, não dizer "bloqueio".

Exemplo GitHub:
```bash
rg -n "GitHub repo / remote / auth / push" ~/.config/makai/knowledge/selector.md
sed -n '1,120p' ~/.config/makai/knowledge/research/github-ops.md
which git gh ssh
git -C /caminho/do/projeto status
git -C /caminho/do/projeto remote -v
```

Ferramenta faltante:
- detectar OS
- mostrar comando de instalação
- perguntar antes de executar
- sem senha no chat
- validar com `which`/`--version`

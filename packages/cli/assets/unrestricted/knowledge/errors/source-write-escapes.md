# Escapes comidos ao gravar código-fonte (o bug do music.ts)

## Objetivo
Evitar que uma gravação de arquivo corrompa escapes de string/regex no código gerado, e detectar quando acontecer.

## Sintoma
Erro de build como `Unterminated string` apontando para uma linha que parece bem-formada no editor, ou um regex que parou de casar.
No music.ts: `"\n"` virou quebra de linha REAL dentro do literal, e `\w`, `\s`, `\$` viraram `w`, `s`, `$`.

## Causa
O conteúdo foi passado por uma camada que INTERPRETA a string (template literal JS, `printf`, `echo -e`, `String.replace` com padrões `$`) antes de gravar. Cada camada come uma barra invertida.
Agravante: `String.replace` trata `$&`, `$``, `$'` e `$$` no texto de substituição como referências ao match, duplicando/truncando o arquivo.

## Como evitar
- Escreva arquivos com escapes via API de escrita crua (write/edit com bytes), nunca via `echo -e` ou template literal que interpola o texto.
- Se precisar montar o texto em JS, use `String.raw` para o template, ou concatene linhas com `String.fromCharCode(92)` para a barra.
- Em `.replace()`, passe uma FUNÇÃO como substituição (`text.replace(a, () => b)`) quando `b` puder conter `$`.

## Como detectar
- Rode `scanText` de `@opencode/util/escape-check` (ou `scripts/check-escapes.ts`): pega string sem fechar, regex sem fechar e escape comido (`[A-Za-z_]w*` onde deveria ser `\w*`).
- Depois de qualquer escrita em massa, compare o tamanho/estrutura do arquivo com o esperado (ex.: `wc -l`, diff contra backup).

## Casos reais
- `packages/app/src/shell/greenhill/music.ts`: corrigido restaurando as duas linhas danificadas; build do módulo voltou a passar.
- AGENTS.md: uma escrita com `$`` no texto duplicou o arquivo; recuperado pela última cópia íntegra e reinserção por concatenação.

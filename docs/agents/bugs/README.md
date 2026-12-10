# Registro de bugs (memoria do gate)

Cada bug e um arquivo .md nesta pasta. O gate (bun script/gate.ts) valida os campos e, para bugs
corrigidos, exige que o teste de regressao exista no repositorio.

Campos obrigatorios (linhas de lista "- Campo: valor"):
- Sintoma: o que o usuario ve
- Causa: a causa raiz (nao o palpite)
- Status: aberto | corrigido | upstream | ignorado

Campos obrigatorios quando Status = corrigido:
- Corrigido em: arquivos alterados
- Teste de regressao: caminho do teste que falha se o bug voltar

Exemplo:

    # Titulo curto do bug

    - Sintoma: ...
    - Repro: passos ou comando
    - Causa: ...
    - Corrigido em: packages/.../arquivo.ts
    - Teste de regressao: packages/.../arquivo.test.ts
    - Status: corrigido

Regra: bug corrigido sem teste de regressao e bug que volta. O gate reprova (status corrigido com
caminho de teste inexistente).

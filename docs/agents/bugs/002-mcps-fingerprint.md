# sync de MCPs reescrevia 8 GB ao alternar dev e dist

- Sintoma: depois de usar o binario de dist, o arranque volta a gravar ~8 GB e o --version demora >20s.
- Repro: rodar dist/.../makai --version, depois o build dev, depois dist de novo; cada alternancia re-sincroniza os MCPs.
- Causa: o fingerprint do syncMcps era version + path.basename(root); dist usa "assets" e o dev usa bootstrap-assets/<hash>, entao a identidade nunca casava entre os dois.
- Corrigido em: packages/cli/src/bootstrap.ts (payloadKey com hash de manifest.json + inventory.json)
- Teste de regressao: packages/cli/src/bootstrap.test.ts
- Status: corrigido

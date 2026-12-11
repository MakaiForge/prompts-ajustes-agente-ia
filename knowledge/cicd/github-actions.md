# CI/CD with GitHub Actions

## Objetivo
Padrões de GitHub Actions para CI/CD de projetos Electron e web como o MakaiUI.

## Conceitos-chave
- Workflows em `.github/workflows/*.yml`
- Jobs e steps organizados em DAG
- Matriz de testes (OS, Node.js versão, arquitetura)
- Caches para dependências (node_modules, cargo target)
- Artefatos de build para releases
- Tags e semver para versionamento automático
- Ambientes (staging, production) para deploy

## Como funciona
1. Cada push abre workflow de lint + typecheck + test
2. Release tag `v*` dispara build + sign + publish
3. Node.js matrix testa em 18, 20, 22
4. macOS + Linux matrix testa plataformas do Electron
5. Artefatos de build ficam como GitHub release assets

### Exemplo de matrix
```yaml
strategy:
  matrix:
    node-version: [18, 20, 22]
    platform: [ubuntu-latest, macos-latest, windows-latest]
```

## Ideias reutilizáveis
- Cache de `node_modules` com `actions/cache` reduz build time drasticamente
- Cache de cargo (Rust) para o motor MakaiCode
- Separar job de build do job de test para paralelismo
- Usar `semantic-release` ou changesets para versionamento automático

## O que NÃO se aplica
- Não rodar testes em `main` diretamente — usar feature branches + PR checks
- Não hardcar senhas/secrets nos workflows — usar GitHub Secrets
- Não fazer deploy manual — automatizar com GitHub Actions

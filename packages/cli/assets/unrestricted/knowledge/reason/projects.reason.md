# Projects — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Estruturar um projeto de software para que ele seja compreensível, modificável e sustentável. A estrutura define como os desenvolvedores pensam sobre o código.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| Feature folders (Installed/Workshop) | Coeso, fácil de deletar | Pode duplicar lógica | Projetos médios (MakaiCode UI) |
| Layer folders (services/controllers) | Separação por responsabilidade | Espalha feature em pastas | Projetos grandes com times |
| Monorepo (tudo num repo) | Compartilhamento fácil, CI único | Build lento, escopo grande | Projetos relacionados (MakaiCode) |
| Multirepo (separado) | Independência, deploy isolado | Integração complexa | Times independentes |

**Ver**: `knowledge/projects/`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `architecture/` — porque estrutura do projeto REFLETE arquitetura
- `git/` — porque estrutura define branches, merges, CI
- `makaicode/` — porque o projeto MakaiCode usa feature folders
- `decisions/` — porque estrutura deve ser registrada como decisão
- `reason/architecture.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: Pasta `utils/` genérica
**Sintoma**: Funções sem relação na mesma pasta
**Causa**: "Não sei onde colocar, joga no utils"
**Solução**: Cada módulo tem seu próprio `utils/` ou `helpers/`

**Anti-padrão**: Barrel files que escondem a estrutura real
**Sintoma**: `import { X } from "@module"` — mas X está em um subdiretório
**Causa**: Barrel re-exporta de muitos lugares
**Solução**: Barrel só para components públicos; evitar re-export de outros módulos

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] Cada pasta tem um propósito claro? (nome explica o conteúdo)
- [ ] Não há pasta `utils/` genérica? (preferir `helpers/`, `lib/`, específico)
- [ ] Barrel files exportam só o necessário?
- [ ] `grep "from.*\.\..*index"` — imports de barrel são consistentes?

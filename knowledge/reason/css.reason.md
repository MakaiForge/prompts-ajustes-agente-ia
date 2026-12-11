# CSS — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Estilos que vazam, quebram, ou são impossíveis de manter. CSS global é frágil — qualquer regra pode afetar qualquer elemento. O problema é escalar estilo sem perder sanidade.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| Tailwind CSS | Zero vazamento, tema consistente, build otimizado | HTML poluído, curva de classes | Projetos novos (MakaiCode UI) |
| CSS Modules | Escopo local, zero runtime | Setup extra, imports explícitos | Projetos médios |
| CSS-in-JS (styled-components) | Dinâmico, props → estilo | Runtime overhead, bundle maior | Componentes com estilo dinâmico complexo |
| CSS global (arquivo .css) | Simples, sem build | Vazamento, difícil de manter | Protótipos, estilos de reset |

**Ver**: `knowledge/css/`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `react/` — porque CSS no React tem padrões específicos (className, styled)
- `performance/` — porque CSS impacta render (Layout Shift, paint)
- `design-patterns/` — porque tema (design tokens) segue o pattern Strategy
- `reason/react.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: CSS raw + Tailwind misturados
**Sintoma**: `sidebar.css` com cores hardcoded + Tailwind classes no mesmo componente
**Causa**: Componente antigo que não foi migrado
**Solução**: Migrar CSS raw para Tailwind ou pelo menos usar variáveis CSS do tema

**Anti-padrão**: Cores hardcoded
**Sintoma**: `color: #3b82f6` em vez de `color: var(--color-primary)`
**Causa**: Cópia direta de exemplo ou protótipo
**Solução**: Definir design tokens e usar variáveis CSS

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] Cores usam variáveis CSS do tema? (`grep -r "#[0-9a-f]" *.css | grep -v "\.css:"`)
- [ ] Não há CSS raw misturado com Tailwind no mesmo componente?
- [ ] Animações usam `transform` + `opacity` (GPU-accelerated)?
- [ ] `z-index` é gerenciado (não mágico)?

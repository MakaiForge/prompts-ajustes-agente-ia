# Framework de Raciocínio — Template Universal

## Objetivo
Fornecer uma estrutura padronizada para raciocinar sobre QUALQUER categoria de conhecimento. Cada `{categoria}.reason.md` segue este template, garantindo que o raciocínio seja consistente, rastreável e conectado.

## O Template

### 1. QUAL O PROBLEMA CENTRAL?
**Pergunta**: Que tipo de problema esta categoria resolve? Qual a dor principal?

**Exemplo (electron)**:
```
Comunicação entre processos (main ↔ renderer) com segurança,
performance e tipagem. O problema central é: como dois processos
isolados trocam dados sem expor o sistema a ataques ou deadlocks?
```

### 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?
**Pergunta**: Quais outras formas de resolver o mesmo problema? Quando usar cada uma?

**Formato**:
```
| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| ... | ... | ... | ... |
```

### 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
**Pergunta**: Que outros conhecimentos são ativados quando uso este? Por quê?

**Formato**:
```
- `categoria/arquivo.md` — porque [razão da conexão]
- `categoria/arquivo.reason.md` — porque [conexão de raciocínio]
```

### 4. QUAL O ANTI-PADRÃO MAIS COMUM?
**Pergunta**: Qual o erro mais frequente de quem usa esse conhecimento? Qual o sintoma?

**Formato**:
```
**Anti-padrão**: [nome]
**Sintoma**: [o que se vê no código]
**Causa**: [por que acontece]
**Solução**: [como corrigir]
```

### 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
**Pergunta**: Checklist rápido — o que checar para saber se fiz certo?

**Formato**: Lista de verificação com 3-5 itens.

---

## Regras de Uso

1. **Cada resposta deve referenciar arquivos .md factuais** da mesma categoria. Ex: `electron.reason.md` referencia `electron/ipc.md`, `electron/security.md`.
2. **Seções 3 e 4 são obrigatórias** — conectam categorias e previnem erros.
3. **Mantenha cada seção em 1-3 parágrafos**. Raciocínio não é enciclopédia.
4. **Use exemplos reais** do projeto MakaiCode sempre que possível.
5. **Seção 5 deve ser acionável** — algo que dá para verificar com grep, busca no código, ou teste.

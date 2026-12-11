# Forge Couple Setup — Configuração para 2 Personagens

## O que é Forge Couple (FC)
Extensão do Forge WebUI que divide a imagem em regiões de atenção e aplica prompts diferentes em cada uma. Permite gerar cenas com múltiplos personagens, cada um com características únicas.

## Versão Instalada
`sd-forge-couple v6.0.1` em `webui/extensions/`

## Configuração no build_prompt()
```json
{
    "forge couple": {
        "args": [
            true,          // enable
            true,          // use common parser
            "Basic",       // modo Basic
            " | ",         // separador entre regiões
            "Horizontal",  // direção Horizontal
            "None",        // background: None
            0.5,           // background weight
            null,          // background model
            "< >",         // delimitadores do common parser
            false,         // include definitions in prompt
            true           // is_api
        ]
    }
}
```

## Sintaxes Compatíveis com FC
| Sintaxe | Função | Exemplo |
|---------|--------|---------|
| `<c:prompt>` | Common prompt (compartilhado por todas as regiões) | `<c:masterpiece, 1girl, beach>` |
| `<c>` | Continua região sem common novo | `<c>, long hair, blue eyes` |
| `<c:common> \| region1 \| region2` | Template completo | `<c:estilo, cena> \| <c>, char1 | <c>, char2` |

## Modos de FC
| Modo | Descrição | Quando usar |
|------|-----------|-------------|
| **Basic** | Split horizontal simples | 2 personagens lado a lado |
| **Basic (Vertical)** | Split vertical | 2 personagens em coluna |
| **Column** | Coluna estreita | Mais personagens estreitos |

## Limitações Conhecidas (da Pesquisa)
| # de Personagens | Qualidade FC | Alternativa |
|------------------|--------------|-------------|
| 1 | Sem FC necessário | Prompt único |
| 2 | ✅ Excelente | FC Basic Horizontal |
| 3 | ⚠️ Aceitável (regiões estreitas) | Prompt único + ADetailer |
| 4+ | ❌ Ruim | Prompt único ou Regional Prompter |

## Quando NÃO usar FC
- 1 personagem (solo) — FC desnecessário
- 3+ personagens — FC degrada qualidade das regiões
- Cenas de grupo grande — usar prompt único com `threesome`, `orgy` etc.

## AArgumentos Importantes
### Background `None`
Sem região de background separada. Toda a imagem é dividida em regiões FC.

### Separador ` | ` (pipe-espaço-pipe)
O FC usa ` | ` para separar as regiões no prompt. Todas as regiões após `<c>` herdam o common.

### Common Parser `< >`
As tags entre `< >` no common parser são tratadas como common prompt aplicado a todas as regiões.

## Fluxo no build_prompt() para 2 Personagens
```
1. Lê estilo de estilo.txt
2. Lê conteúdo da cena (não o nome do arquivo)
3. Lê conteúdo da roupa (não o nome do arquivo)
4. Lê conteúdo da posição (não o nome do arquivo)
5. Monta common = estilo + cena + posição
6. Região 1: <c:{common}>, 2girls, char1_tags, roupa
7. Região 2: <c>, 2girls, char2_tags, roupa
8. Prompt final = Região1 + " | " + Região2
9. FC args incluídos em alwayson_scripts
```

## Erros Comuns (e Correções)
| Erro | Causa | Correção |
|------|-------|----------|
| Só aparece 1 personagem | `2girls` faltando nas regiões | Adicionar `2girls` a cada char_parts |
| Personagens misturados | FC com background errado | Usar `None` como background |
| Prompt sem sentido | Nome de arquivo usado em vez de conteúdo | Usar `read_wildcard()` não `load_wildcards()` |
| Regiões desiguais | Canvas muito estreito para 2 chars | Usar 1024×1024 ou maior |
# AI Workflows — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Combinar modelos, ferramentas, prompts e parâmetros em uma sequência reprodutível para obter um resultado consistente. Workflow é a RECEITA — sem ela, cada geração é um tiro no escuro.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| ComfyUI workflow | Visual, reprodutível, compartilhável | Curva de aprendizado | Workflows complexos |
| Prompt template (txt) | Simples, versionável | Manual, sem automação | Workflows simples |
| Script Python (SD API) | Automatizável, integração | Requer codificação | Batch processing, MakaiCode integration |
| A1111/Forge script | UI familiar, extensível | Só na UI | Uso interativo |

**Ver**: `knowledge/ai-workflows/`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `ai-image-gen/` — porque workflows usam modelos
- `ai-tools/` — porque workflows encadeiam ferramentas
- `sd-webui/` — porque workflows rodam no SD WebUI
- `stable-models/` — porque workflow precisa do modelo certo
- `reason/ai-image-gen.reason.md` — conexão direta

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: Workflow não versionado
**Sintoma**: "Funcionava mês passado, agora não funciona mais"
**Causa**: Modelo/LoRA foi atualizado e quebrou o workflow
**Solução**: Salvar workflow + versões dos modelos usados

**Anti-padrão**: Workflow sem fallback
**Sintoma**: "Se o ControlNet falha, a geração inteira é lixo"
**Causa**: Ferramenta obrigatória sem fallback
**Solução**: Workflow com ramos: tentar ControlNet, se falhar, gerar sem

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] Workflow é versionado (git)?
- [ ] Modelos e LoRAs usados estão documentados?
- [ ] Workflow tem fallback se ferramenta falha?
- [ ] Reprodutível: mesma seed → mesma imagem?

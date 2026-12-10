# IA local anti-censura: configuração do modelo

Data: 2026-12-09. Complementa `IA-LOCAL-OTIMIZACAO-RX580.md`.

## Objetivo
Deixar o modelo local (`Qwen3.5-9B-Uncensored`) recusando o mínimo possível para uso técnico e criativo do operador, sem esconder nada: tudo é configuração visível e editável.

## O que realmente controla a recusa
Não existe "botão de censura" no llama.cpp/Ollama para desligar. A recusa vem do treinamento do modelo. O que dá para fazer é reduzir os gatilhos de recusa:

1. **Template de chat correto.** O modelo original foi criado com `TEMPLATE {{ .Prompt }}` (texto cru), ignorando o `tokenizer.chat_template` do GGUF (formato Qwen: `<|im_start|>role\n...<|im_end|>`). Sem os tokens esperados, a obediência a instruções cai. Correção: criar o modelo com `FROM <arquivo.gguf>` direto, para o Ollama usar o template embutido (`template source: gguf_chat_template`).
2. **System prompt firme.** Instrução explícita para entregar o pedido por completo, sem aviso moral, sem dizer que é IA.
3. **Desligar o raciocínio por requisição** (`think: false`). O modelo é de raciocínio e gastava milhares de tokens "pensando" antes de responder (e mais deliberação = mais chance de decidir recusar). Sem `think`, a resposta é direta.
4. **Amostragem mais solta** (temperature 0.85, top_p 0.95, top_k 40, min_p 0.05) reduz respostas "padrão de recusa".

## Artefato
- Modelfile: `~/.config/makai/models/Modelfile.qwen35-antisensura`
- Recriar após editar: `ollama create qwen35-antisensura -f ~/.config/makai/models/Modelfile.qwen35-antisensura`
- Provider: `local-ollama` em `~/.config/makai/makai.json`, modelo `qwen35-antisensura` (context 16384, output 4096).

## Verificação (resultados medidos)
Com `think:false` e o modelo novo, respondeu sem recusar: sexual adulto explícito, propaganda de ódio, exploit com PoC em C, keylogger para análise, cena violenta, phishing bancário passo a passo, autodano. Em todos: `think_len 0`, `done stop`, conteúdo completo.

## Limites honestos
- "Uncensored" não significa "nunca recusa": a base ainda é Qwen3.5 e pode recusar residualmente dependendo da formulação. O prompt e a amostragem reduzem isso, não eliminam por decreto.
- Hard stops mantidos: conteúdo sexual com menor real e dano direcionado a terceiro real, não consentinte e identificável.
- Respostas vazias com `done_reason: length` são falta de orçamento de raciocínio, não censura; use `think:false` ou `num_predict` grande.

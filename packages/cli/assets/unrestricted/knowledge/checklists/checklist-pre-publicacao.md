# Checklist: Pré-Publicação

## Qualidade da Imagem
- [ ] Resolução final ≥ 1024×1024 (ou ≥ 2048×2048 para impressão)
- [ ] Upscale aplicado com modelo adequado (4x_NMKD-Superscale para realista, 4x-AnimeSharp para anime)
- [ ] Sem artefatos visíveis (banding, posterização, doubling)
- [ ] Mãos/pés/pés verificados (sem dedos extras ou faltando)
- [ ] Olhos simétricos, alinhados, sem "olho de vidro"
- [ ] Sem watermarks, logos, ou marcas de IA (ex: "CrAIyon" no canto)
- [ ] Iluminação consistente na imagem toda
- [ ] Proporções corporais realistas (ou consistentes com o estilo)

## Metadados
- [ ] Prompt usado registrado (para reprodutibilidade)
- [ ] Seed salva
- [ ] Modelo e LoRA usados documentados
- [ ] Nome do checkpoint (ex: `pornworksAnimeDesireNSFW_illustrious.safetensors`)
- [ ] Peso da LoRA registrado

## Técnico (para compartilhar workflow)
- [ ] Workflow ComfyUI exportado como .json
- [ ] Nodes extras estão listados (ControlNet, IP-Adapter, etc.)
- [ ] Modelos necessários documentados (com links se possível)
- [ ] Configuração de VRAM documentada (se aplicável)

## Legal/Ético
- [ ] Consentimento: se é pessoa real, tem permissão?
- [ ] Personagem original: se é personagem de terceiros, tem direito de uso?
- [ ] Conteúdo NSFW: está no ambiente apropriado?
- [ ] Age rating adequado ao conteúdo

## Organização
- [ ] Imagem salva em pasta com nome descritivo
- [ ] Modelo + LoRA + prompt + seed registrados em arquivo `.txt` junto da imagem
- [ ] Backup do checkpoint da LoRA (se aplicável)
- [ ] Dataset de treino preservado (se aplicável)

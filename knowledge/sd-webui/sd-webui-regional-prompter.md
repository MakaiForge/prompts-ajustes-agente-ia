## Objetivo
Documentar o sd-webui-regional-prompter, o plugin que permite aplicar prompts diferentes para regioes espaciais diferentes de uma imagem, para entender como controle regional funciona e como pode inspirar o MakaiCode.

## Conceitos-chave
- **Regional Prompting**: aplicar prompts diferentes para regioes espaciais distintas (ex: rosto com um prompt, corpo com outro)
- **Attention masks**: mascaras de atencao que guiam o modelo para focar em regioes especificas durante a geracao
- **Matrix mode**: modo em que cada regiao tem uma matriz de atencao independente
- **Attention mode**: modo em que as regioes compartilham a mesma matriz de atencao
- **Region types**: circle, rectangle, polygon — formas geometricas que definem regioes
- **Prompt blending**: combinacao suave de prompts entre regioes adjacentes

## Como funciona
1. Usuario define regioes na imagem (circulos, retangulos, poligonos)
2. Cada regiao recebe um prompt separado
3. Durante a geracao, o sistema cria mascaras de atencao para cada regiao
4. O modelo recebe todos os prompts e mascaras simultaneamente
5. As atencoes sao combinadas para gerar a imagem final com cada regiao seguindo seu prompt

**Arquitetura de arquivos**:
| Arquivo | Funcao |
|---|---|
| `scripts/rp.py` | Script principal — classe Script com process(), ui() |
| `scripts/rps.py` | Sistema de prompts regionais (parsers, formatos) |
| `scripts/attention.py` | Logica de atencao e mascaras |
| `scripts/regions.py` | Definicoes de regioes geometricas |
| `scripts/latent.py` | Manipulacao de latent space para blending |

## Ideias reutilizáveis para MakaiCode
- **Regional rendering**: conceito de dividir a viewport em regioes com efeitos/rendering diferentes pode ser aplicado a wallpapers multi-layer
- **Attention mask analogy**: mascaras de atencao sao similares a blend masks no nosso pipeline de efeitos
- **Prompt blending**: combinacao suave entre regioes análoga a blend de texturas no MakaiCode
- **Geometric regions**: circles/rectangles/polygons podem ser usadas para definir areas de efeito no MakaiCode

## O que NÃO se aplica
- Funciona no pipeline de geracao PyTorch — nao aplicavel diretamente ao pipeline wgpu do MakaiCode
- Mascarar atencao em diferentes camadas do UNet é especifico de transformers de difusao
- O conceito de "prompt" nao existe no MakaiCode (seus assets sao JSON + shaders)
- Regioes de atencao em latent space sao uma abstração especifica de SD

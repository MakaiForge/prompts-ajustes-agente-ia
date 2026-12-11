## Objetivo
Entender o formato dos arquivos de projeto do Wallpaper Engine (project.json e scene.json) para poder parseá-los no MakaiCode e criar uma pipeline de leitura consistente.

## Conceitos-chave
- **project.json**: metadados do wallpaper (título, tags, tipo, rating, preview, workshop id)
- **scene.json**: descrição completa da cena (camera, general settings, lista de objetos com efeitos)
- **scene.json.original**: cópia fiel do arquivo original do autor (não editada pelo WE editor)
- scene.json e scene.json.original diferem em:
  - Formatação: WE usa indentação com tabs e espaços (formato WE editor); MakaiCode normaliza para JSON padrão
  - Resolução ortográfica: WE editor reescreve width/height conforme preview; MakaiCode deve normalizar
  - Origin dos objetos: WE editor pode recalcular origin baseado em alinhamento; MakaiCode usa o original
- Ambos têm a mesma semantic (mesmos nomes de campos, mesma estrutura)

## Como funciona
### project.json — estrutura principal
```json
{
    "contentrating": "Mature",
    "description": "...",
    "file": "scene.json",
    "general": {
        "properties": {
            "schemecolor": {
                "order": 0,
                "text": "ui_browse_properties_scheme_color",
                "type": "color",
                "value": "0.729 0.541 0.478"
            },
            "x_ray_size": {
                "fraction": true,
                "max": 2,
                "min": 0,
                "order": 100,
                "precision": 2,
                "step": 0.1,
                "text": "x-ray size",
                "type": "slider",
                "value": 1
            }
        }
    },
    "preview": "preview.jpg",
    "tags": ["CGI"],
    "title": "[kidmo] NTR x-ray",
    "type": "scene",
    "version": 2,
    "visibility": "public",
    "workshopid": "2170137661",
    "workshopurl": "steam://url/CommunityFilePage/2170137661"
}
```

Campos-chave do project.json:
| Campo | Tipo | Significado para MakaiCode |
|---|---|---|
| `type` | string | `"scene"` → usar scene.json parser; possíveis: `"video"`, `"image"`, `"shader"` |
| `file` | string | nome do arquivo de cena principal (sempre scene.json para type=scene) |
| `general.properties` | object | propriedades expostas ao usuário; mapear para uniforms do shader |
| `contentrating` | string | `"Mature"`, `"Everyone"`, etc. — filtrar se necessário |
| `tags` | array | categorias do workshop (CGI, Anime, etc.) |
| `workshopid` | string | id do item na Steam Workshop |
| `version` | int | versão do formato (2 = formato atual) |

### general.properties — propriedades do usuário
Cada propriedade tem:
- `type`: `"color"`, `"slider"`, `"texture"`, `"bool"`, `"enum"`, `"dropdown"`, etc.
- `value`: valor padrão
- `min`/`max`: range para sliders
- `step`: incremento
- `fraction`: se é float (vs int)
- `precision`: casas decimais
- `user` reference: nome da propriedade para referência em constantshadervalues

### scene.json — estrutura principal
```json
{
    "camera": { "center": "...", "eye": "...", "up": "..." },
    "general": {
        "ambientcolor": "...",
        "bloom": false,
        "clearcolor": "...",
        "orthogonalprojection": { "height": 768, "width": 1366 },
        "fov": 50.0,
        "nearz": 0.01,
        "farz": 10000.0,
        ...
    },
    "objects": [
        {
            "alignment": "center",
            "alpha": 1.0,
            "angles": "0 0 0",
            "brightness": 1.0,
            "color": "1 1 1",
            "colorBlendMode": 0,
            "copybackground": true,
            "effects": [
                {
                    "file": "effects/xray/effect.json",
                    "id": 41,
                    "name": "kidmo NTR x-ray",
                    "passes": [
                        {
                            "constantshadervalues": {
                                "multiply": 1,
                                "size": { "user": "x_ray_size", "value": 1 }
                            },
                            "id": 9,
                            "textures": [null, "NTR_Call_Nude_42", "particle/halo_6"]
                        }
                    ],
                    "visible": true
                }
            ],
            "id": 39,
            "image": "models/NTR_Call_Lingerie_23.json",
            "origin": "683 384 0",
            "parallaxDepth": "1 1",
            "perspective": false,
            "scale": "1 1 1",
            "size": "1366 768",
            "solid": true,
            "visible": true
        }
    ],
    "version": 0
}
```

### Modelo do objeto (models/*.json)
```json
{
    "autosize": true,
    "material": "materials/NTR_Call_Lingerie_23.json"
}
```
- `autosize`: se true, o modelo ocupa o tamanho inteiro da viewport
- `material`: referência para o material JSON que define o shader e texturas base

## Ideias reutilizáveis para MakaiCode
- **Parser de project.json**: extrair `type`, `general.properties` (para criar sliders/color pickers na UI), `workshopid`, `tags`
- **Parser de scene.json**: caminhar a árvore objects → effects → passes → materiais → shaders
- **constantshadervalues mapping**: mapear `user` references às propriedades do project.json para expor como controles na UI do MakaiCode
- **Normalização de formato**: scene.json do WE usa formato não-JSON padrão (indentação mista); scene.json.original é a fonte confiável
- **Cache de parsed data**: uma vez parseado, guardar em formato intermediário (IR) para não reparsear a cada frame
- **Detecção de tipo**: `project.json.type` dita qual pipeline de renderização usar (scene → 3D renderer, video → video decoder, image → texture blit)

## O que NÃO se aplica
- O formato `scene.pkg` é um binário empacotado (LZMA ou similar) — MakaiCode pode precisar de um despacker, ou usar o formato scene.json direto quando disponível
- O `scene.json.original` é redundante quando já temos scene.json — pode ser usado para validação mas não é necessário para renderização
- Propriedades como `camerashake`, `cameraparallax`, `camerafade` são features de UI/interação do WE editor — MakaiCode pode suportar parciais ou ignorar
- O campo `version` no scene.json (nível raiz) é 0 para cenas simples; o `version` no project.json é a versão do formato do projeto (2 = atual)
- `zcompat/` patches são para compatibilidade web (patches de JS) — irrelevantes para renderização nativa

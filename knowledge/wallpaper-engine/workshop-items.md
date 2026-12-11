## Objetivo
Documentar os 3 itens do Steam Workshop estudados para servir como casos de uso e prova de conceito para o MakaiCode Wallpaper Engine, mostrando como wallpapers reais são estruturados e quais efeitos eles utilizam.

## Conceitos-chave
- Os 3 itens do Workshop estão em `/mnt/b850fe7f-288f-4205-b8ea-0a0dafea098a/SteamLibrary/steamapps/workshop/content/431960/`
- Todos os 3 são do tipo `"scene"` (definido em project.json)
- Item 884307090 é o mais completo e estudado — contém assets extraídos em `$HOME/wallpaper_extracted/` (shaders, effects, models, materials)
- Items 1713277605 e 2406441922 estão em formato empacotado (.scene.pkg) — não extraídos

## Como funciona
### Item 1: 884307090 — "[kidmo] NTR x-ray" (ESTUDADO EM PROFUNDIDADE)
**Localização**: `/mnt/b850fe7f-288f-4205-b8ea-0a0dafea098a/SteamLibrary/steamapps/workshop/content/431960/884307090/`
**Extraído em**: `$HOME/wallpaper_extracted/`

**project.json**:
- `type`: `"scene"`
- `title`: `"[kidmo] NTR x-ray"`
- `tags`: `["CGI"]`
- `contentrating`: `"Mature"`
- `workshopid`: `"2170137661"`
- `general.properties`: `schemecolor` (cor de fundo) + `x_ray_size` (slider 0-2, step 0.1, default 1) — **este é o user property que controla o efeito x-ray**

**Structure**:
```
884307090/
├── project.json          (metadados + user properties)
├── preview.jpg / preview.png
├── scene.json            (cena principal)
├── scene.json.original   (original WE)
├── audio/                (11 faixas de áudio .ogg como musica)
├── video/                (56 arquivos .webm teste + video.webm)
├── imgs/                 (51 imagens JPG de preview/thumbnails)
├── source/               (error.jpg — source reference)
├── style/default.css
├── js/ (index.js, etc.)   (bundle do editor web)
└── map/                  (source maps)
```

**Efeitos aplicados**:
- Efeito xray no objeto principal (model 3D: NTR_Call_Lingerie_23.json)
- O efeito xray usa `shaders/effects/xray.frag` + `shaders/effects/xray.vert`
- Material: `materials/effects/xray.json` (blending: normal, depthtest: disabled, cullmode: nocull)
- Texturas do pass:
  - Texture 0 (null): framebuffer principal
  - Texture 1: `NTR_Call_Nude_42` (textura de blend/mask)
  - Texture 2: `particle/halo_6` (sprite de partícula halo)

**constantshadervalues**:
```json
{
    "multiply": 1,
    "size": { "user": "x_ray_size", "value": 1 }
}
```
- `multiply` é um valor hardcoded (1.0)
- `size` referencia a propriedade do usuário `x_ray_size` do project.json

**Shader xray.frag flow**:
1. Sample framebuffer (g_Texture0) — resultado atual do render
2. Sample mask texture (g_Texture1 / NTR_Call_Nude_42) — define onde o efeito aplica
3. Calculate blend mask com `g_Multiply`
4. Unproject per-pixel para criar distorção radial a partir do mouse (g_PointerPosition)
5. Sample sprite texture (g_Texture2 / halo) no UV desprojectado
6. Aplicar blending: `ApplyBlending(BLENDMODE, albedo.rgb, mask.rgb, blend)`
7. Output: `gl_FragColor = albedo`

**Assets do MakaiCode relevantes**:
- Modelo 3D: `$HOME/wallpaper_extracted/models/NTR_Call_Lingerie_23.json` (modelo JSON com autosize + material)
- Texturas: `NTR_Call_Lingerie_23.tex` (LZ4+DXT comprimido), `NTR_Call_Nude_42.tex` (mesmo formato)
- Shaders GLSL: `xray.frag` + `xray.vert` (precisa de conversão para WGSL — nosso glsl2wgsl.rs)
- Material effect: `materials/effects/xray.json`

### Item 2: 1713277605 — "Kaguya&Chika [R-18]"
**Localização**: `/mnt/b850fe7f-288f-4205-b8ea-0a0dafea098a/SteamLibrary/steamapps/workshop/content/431960/1713277605/`
**Formato**: scene.pkg (compactado, não extraído)

**project.json**:
- `type`: `"scene"`
- `title`: `"Kaguya&Chika[R-18]"`
- `tags`: `["Anime"]`
- `contentrating`: `"Mature"` (R-18)
- Sem `version` campo
- Sem `description` campo

**Notas para MakaiCode**:
- Empacotado como .scene.pkg (11MB) — precisa de descompactação ou bypass
- Provavelmente usa estrutura similar ao item 1 (scene.json + shaders + models + materials)
- Anime tag sugere shader de color grading e possivelmente effect blend

### Item 3: 2406441922 — "辉夜ちゃん千花ちゃん 魔改 edited"
**Localização**: `/mnt/b850fe7f-288f-4205-b8ea-0a0dafea098a/SteamLibrary/steamapps/workshop/content/431960/2406441922/`
**Formato**: scene.pkg (compactado, não extraído)

**project.json**:
- `type`: `"scene"`
- `title`: `"辉夜ちゃん千花ちゃん 魔改edited"` (edição chinesa/japonesa)
- `tags`: `["Anime"]`
- `contentrating`: `"Mature"` (R-18)
- `version`: 0 (formato antigo)
- `description`: em chinês/japonês (descreve edição de um wallpaper existente)

**Notas para MakaiCode**:
- Semelhante ao item 2 em estrutura e formato
- `version: 0` indica formato antigo — pode ter diferenças no schema de scene.json
- Provavelmente usa mesma paleta de efeitos dos itens Anime

## Ideias reutilizáveis para MakaiCode
- **Pipeline de extração**: criar ferramenta para ler .scene.pkg → extrair scene.json + assets → formato legível para MakaiCode
- **Identificação de tipo**: `project.json.type` → decisão do pipeline (scene → 3D render, video → video player, image → texture blit)
- **Classificação por tags**: tags do Workshop (`["CGI"]`, `["Anime"]`) podem ser usadas para categorizar e pré-selecionar efeitos
- **User properties**: mapear `general.properties` do project.json para controles reativos na UI do MakaiCode (sliders, color pickers)
- **Efeito xray como caso de estudo**: o item 884307090 tem o efeito xray que é ideal para testar nosso pipeline de shaders — pode ser o "hello world" do MakaiCode shader pipeline

## O que NÃO se aplica
- Os 56 arquivos .webm de vídeo no item 884307090 são testes do autor — não são assets de produção do wallpaper (são testes de vídeo, não wallpaper de vídeo)
- Os arquivos JS/CSS/HTML do editor web são irrelevantes para renderização em produção MakaiCode
- O formato .scene.pkg requer engenharia reversa ou uso de ferramenta WE para descompactar — MakaiCode pode preferir distribuição em formato scene.json+assets
- Os 51 .jpg no item 884307090 são thumbnails de preview do editor de imagens — não são necessários para renderização
- O `scene.json` do item 1 é uma versão editada (WE editor reescalou para 1366×768); a `scene.json.original` mantém a resolução original (1280×1443) — MakaiCode deve preferir ou normalizar ambas

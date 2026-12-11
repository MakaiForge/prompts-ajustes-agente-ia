# Plano de Expansão dos Wildcards — SD WebUI Forge

Este documento mapeia TUDO que precisa ser criado nos wildcards para cobrir todas as categorias: cenas, roupas, posições Kama Sutra (lésbico, hétero, futanari), fetiches, personagens e ADetailer. Serve como checklist e guia de implementação.

---

## 1. CATEGORIAS EXISTENTES (já funcionando)

```
wildcards/
├── personagens/   → lila/, betty/, guto/, lila-futa/
├── cena/          → quarto, praia, supermercado, shopping, parque
├── roupa/         → nua, lingerie-preta, lingerie-branca, bikini, camisola
├── acao/          → 18 ações (deitada, sentada, cachorrinho, lesbicas, etc.)
├── sexo/lesbian/  → 8 arquivos (ações, posições, dildo, fisting, oral, tribbing, etc.)
├── sexo/hetero/   → 5 arquivos (anal, blowjob, cowgirl, doggy, penetracao)
├── adetailer/     → 4 JSONs + 4 TXTs (rosto, olhos, maos, vagina)
├── estilo.txt     → prompt qualidade universal
├── negativo.txt   → prompt negativo universal
└── personagem/    → wildcards genéricos (olhos, cabelo, boca, etc.)
```

---

## 2. CENAS (LOCAIS) — expandir de 5 para 30

### Fase 1 — Básicas (já existem: 5)
quarto, praia, supermercado, shopping, parque

### Fase 2 — Urbanas (10 novas)
rua, calcada, beco, estacionamento, telhado, varanda, escada, elevador, corredor, vestiario

### Fase 3 — Comerciais (5 novas)
igreja, escola, academia, biblioteca, cinema

### Fase 4 — Domésticas (5 novas)
cozinha, banheiro, sala, quintal, lavanderia

### Fase 5 — Naturais (5 novas)
piscina, debaixo-dagua, jardim, floresta, montanha

---

## 3. ROUPAS — expandir de 5 para 25

### Fase 1 — Existentes (5)
nua, lingerie-preta, lingerie-branca, bikini, camisola

### Fase 2 — Dia a dia (5 novas)
jeans, saia-curta, vestido, social, uniforme

### Fase 3 — Sensuais (5 novas)
transparente, couro, latex, fio-dental, meia-arrastao

### Fase 4 — Fantasia (5 novas)
cosplay, fantasia, esportivo, praia-roupa, pijama

### Fase 5 — Tema (5 novas)
empregada, enfermeira, professora, policial, militar

---

## 4. KAMA SUTRA — POSIÇÕES SEXUAIS

Referências: Kama Sutra original (64 posições), "The Lesbian Kama Sutra" (Kat Harding), "Lesbian Sex: 101 Lovemaking Positions" (Jude Schell).

### 4.1 Posições Lésbicas (30 posições)

#### Preliminares / Técinas (6)
- `massagem` — massageando corpo inteiro
- `contato-peito` — contato de seios, grinding
- `contato-pernas` — pernas entrelaçadas, grinding
- `siririca` — dedilhando clitóris
- `fingering` — penetração digital
- `siririca-mutua` — masturbação mútua

#### Oral (5)
- `oral-deitada` — cunnilingus deitada
- `oral-sentada` — cunnilingus sentada (face sitting)
- `oral-em-pe` — cunnilingus em pé
- `69` — 69 clássico
- `69-lado` — 69 de lado (spoon)

#### Tesoura / Tribbing (4)
- `tesoura-frente` — scissoring frente a frente
- `tesoura-costas` — scissoring de costas
- `tesoura-pe` — scissoring em pé
- `lotus` — posição lótus (sentadas, pernas entrelaçadas)

#### Dildo / Strap-on (5)
- `strap-on-frontal` — strap-on frontal
- `strap-on-costas` — strap-on por trás
- `strap-on-sentada` — strap-on sentada
- `strap-on-cadeirinha` — uma carregando a outra
- `dildo-duplo` — dildo duplo (ambas penetradas)

#### Variações de Penetração (6)
- `cadeirinha` — uma segura a outra, penetração
- `colher` — spooning com penetração
- `sentada-frente` — cowgirl invertido
- `sentada-costas` — cowgirl de costas
- `papai-mamae` — missionário lésbico
- `cachorrinho` — doggy lésbico

#### Acrobáticas (4)
- `69-em-pe` — 69 em pé
- `estrela` — estrela do mar (braços e pernas abertas)
- `ponte` — arco, uma de 4 apoiando a outra
- `pretzel` — pernas entrelaçadas complexas

### 4.2 Posições Hétero (30 posições)

#### Penetração Frontal (8)
- `missionario` — papai-e-mamãe
- `missionario-pernas-alto` — pernas nos ombros
- `missionario-fechada` — pernas juntas
- `cowgirl` — mulher por cima
- `cowgirl-invertida` — de costas
- `cowgirl-ajoelhada` — mulher ajoelhada por cima
- `amazon` — mulher por cima, pernas do homem estendidas
- `sereia` — mulher de lado, pernas do homem entre as suas

#### Penetração Traseira (6)
- `doggy` — quatro apoios
- `doggy-deitado` — deitado de bruços
- `cachorrinho-aberto` — joelhos abertos
- `colher` — spooning
- `colher-invertida` — homem atrás, deitado
- `joelhada-traseira` — ajoelhada, homem por trás

#### Sentadas (6)
- `lotus` — lótus (frente a frente, sentados)
- `lótus-invertida` — de costas
- `cadeira` — homem sentado, mulher de frente
- `cadeira-costas` — homem sentado, mulher de costas
- `tesoura` — pernas do homem entre as da mulher
- `indrani` — mulher deitada, pernas dobradas, homem ajoelhado

#### Em Pé (5)
- `em-pe-frente` — de frente
- `em-pe-costas` — de costas
- `em-pe-cadeirinha` — homem segurando a mulher
- `em-pe-mesa` — mulher na borda da mesa
- `em-pe-parede` — mulher encostada na parede

#### Oral (5)
- `oral-masculino` — mulher fazendo oral
- `69` — 69 hétero
- `oral-sentado` — mulher ajoelhada, homem sentado
- `irrumatio` — homem em pé, mulher ajoelhada
- `face-sitting` — mulher sentada no rosto do homem

### 4.3 Posições Futanari (20 posições)

A futanari (Lila-futa) tem vagina + pênis. Pode assumir papel ativo ou passivo.

#### Futanari x Fêmea (10)
- `futa-frontal` — futa penetrando mulher de frente
- `futa-costas` — futa penetrando por trás
- `futa-oral` — futa recebendo oral
- `futa-cowgirl` — mulher por cima da futa
- `futa-doggy` — mulher de 4, futa penetrando
- `futa-sentada` — futa sentada, mulher montando
- `futa-69` — 69 com futa
- `futa-cadeirinha` — futa carregando a mulher
- `futa-anal` — futa penetrando anus
- `futa-dupla` — duas futas (Lila-futa + outra futanari)

#### Futanari x Macho (5)
- `futa-ativo-macho` — futa penetrando homem
- `futa-passivo-macho` — homem penetrando futa
- `futa-oral-macho` — homem fazendo oral na futa
- `futa-bj` — futa fazendo oral no homem
- `futa-69-macho` — 69 futa-homem

#### Futanari Auto (5)
- `futa-solo` — masturbação futa
- `futa-duplo` — penetrando própria vagina com o pênis
- `futa-esguicho` — ejaculação futa
- `futa-com-dildo` — futa usando dildo no anus
- `futa-com-vibrador` — futa usando vibrador no clitóris

---

## 5. FETICHE (5 categorias, 20 posições)

### Watersports (4)
- `mijando-pe` — mijando em pé
- `mijando-joelhada` — mijando ajoelhada
- `mijando-deitada` — mijando deitada
- `chuva-dourada` — golden shower, uma mijando na outra

### Scat (4)
- `defecando-agachada` — defecando de cócoras
- `defecando-sentada` — defecando sentada
- `comendo` — coprofagia
- `espalhando` — espalhando fezes pelo corpo

### BDSM (6)
- `algemadas` — mãos algemadas
- `vendadas` — olhos vendados
- `cordas` — shibari, amarrada com cordas
- `spanking` — palmadas
- `dominacao` — dominatrix/submissa
- `pegging` — futa usando strap-on no homem

### Inflação / Bukkake (3)
- `bukkake` — várias ejaculações no corpo/rosto
- `inflation-vaginal` — barriga inchada (cumflation)
- `inflation-anal` — anus cheio

### Outros (3)
- `gravida` — grávida (barriguda)
- `lactancia` — amamentando, leite
- `publico` — sendo visto em público, exibicionismo

---

## 6. PERSONAGENS — expandir de 4 para 10+

### Atuais (4)
- Lila — 1girl, cabelo preto, olhos castanhos amendoados
- Betty — 1girl, cabelo loiro, olhos azuis marinhos
- Guto — 1boy, cabelo castanho
- Lila-futa — futa, mesmo físico da Lila + pênis

### Novas (6+)
- Priscila — 1girl, cabelo ruivo, olhos verdes, sardas, corpo atlético
- Jéssica — 1girl, cabelo rosa, olhos violeta, estilo alternativo, piercings
- Cauê — 1boy, cabelo preto cacheado, forte/bombado, barba
- Caolão — 1boy, careca, tatuagens, corpo musculoso
- Lucas — 1boy, cabelo loiro, olhos azuis, magro
- Ricardo — 1boy, cabelo grisalho, mais velho, barba grisalha

Cada personagem precisa de 10 arquivos .txt:
cabelo, olhos, boca, seios, bunda, pele, maquiagem, acessorios, genero (+ nome para futa)

---

## 7. ADETAILER — manutenção dos tabs

### Atuais (4)
- `rosto.json` — face_yolov8n.pt, SEP por personagem, denoising 0.35
- `olhos.json` — full_eyes_detect_v1.pt, SEP por personagem, denoising 0.45
- `maos.json` — hand_yolov8n.pt, denoising 0.35
- `vagina.json` — pussyV2.pt, denoising 0.35

### Possíveis adições
- `seios.json` — adetailer_nipples_segm_v20 ou female-breast-v4.7.pt, SEP por personagem
- `bunda.json` — assdetailer-seg.pt

---

## 8. FASES DE IMPLEMENTAÇÃO

### Fase 0 — Fundação (já feita)
- ADetailer olhos atualizado com full_eyes_detect_v1.pt
- Denoising ajustado para 0.45
- SEP adicionado ao prompt dos olhos
- 8 templates criados em scripts/templates/

### Fase 1 — Wildcards de Cena (30 arquivos)
Criar todos os .txt em `wildcards/cena/`

### Fase 2 — Wildcards de Roupa (25 arquivos)
Criar todos os .txt em `wildcards/roupa/`

### Fase 3 — Kama Sutra Lésbico (30 arquivos)
Criar `wildcards/sexo/lesbian/kamasutra/` com cada posição

### Fase 4 — Kama Sutra Hétero (30 arquivos)
Criar `wildcards/sexo/hetero/kamasutra/` com cada posição

### Fase 5 — Kama Sutra Futanari (20 arquivos)
Criar `wildcards/sexo/futanari/kamasutra/` com cada posição

### Fase 6 — Fetiche (20 arquivos)
Criar `wildcards/sexo/fetiche/` com watersports, scat, bdsm, etc.

### Fase 7 — Novos Personagens (6+)
Criar pastas em `wildcards/personagens/` com 10 arquivos cada

### Fase 8 — Script de Lote (`batch/gerar-lote.py`)
Script que:
- Aceita `--count N` (1 a 1000+)
- Barra de progresso no terminal: `[ 45% ] 45/100 | lila,betty | praia | tesoura`
- Randomiza template, posição, roupa, cena, seed
- Steps mínimo 41 (fixo)
- Checkpoint a cada 10 imagens
- Saída em `scripts/outputs/lote-{data}/`

---

## 9. RESUMO DE ARQUIVOS

| Categoria | Atual | Nova meta |
|-----------|-------|-----------|
| Cena | 5 | 30 |
| Roupa | 5 | 25 |
| Ação | 18 | 18 (ok) |
| Personagens | 4 | 10 |
| Kama Sutra Lésbico | 0 | 30 |
| Kama Sutra Hétero | 0 | 30 |
| Kama Sutra Futanari | 0 | 20 |
| Fetiche | 0 | 20 |
| ADetailer | 4 | 4-6 |
| **Total** | **~55** | **~190+** |

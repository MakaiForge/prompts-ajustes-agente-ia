# Playbook: Gerar Imagem com Script Python

## Objetivo
Gerar imagens via script Python usando sd-scripts, Forge API ou ComfyUI API, sem interface gráfica.

## Pré-requisitos
- Python 3.10+ com PyTorch e CUDA
- Modelo base baixado (checkpoint `.safetensors`)
- LoRA treinada (opcional)
- GPU com VRAM suficiente

## Opção 1: sd-scripts gen_img.py (Standalone)

### Comando Básico
```bash
python gen_img.py \
    --ckpt "modelo.safetensors" \
    --prompt "1girl, masterpiece" \
    --negative_prompt "low quality" \
    --seed 42 \
    --steps 28 \
    --scale 7 \
    --W 1024 --H 1024 \
    --batch_size 1 \
    --outdir "output/"
```

### Com LoRA
```bash
python gen_img.py \
    --ckpt "modelo.safetensors" \
    --network_module networks.lora \
    --network_weights "lora-personagem.safetensors" \
    --network_mul 0.8 \
    --prompt "trigger_word, 1girl, masterpiece" \
    --negative_prompt "low quality" \
    --seed 42 --steps 28 --scale 7 \
    --W 1024 --H 1024 \
    --outdir "output/"
```

### Batch de Prompts
```bash
python gen_img.py \
    --ckpt "modelo.safetensors" \
    --prompt_file "prompts.txt" \
    --batch_size 4 \
    --outdir "output/batch/"
```
Formato do `prompts.txt`:
```
1girl, trigger_word, blue hair, smile
1girl, trigger_word, red dress
1girl, trigger_word, holding sword
```

## Opção 2: Forge API (HTTP)

### Iniciar servidor Forge em modo API
```bash
python webui.py --api --nowebui --port 7861
```

### Script Python
```python
import json
import requests
import base64
from pathlib import Path

def generate(
    prompt: str,
    negative_prompt: str = "",
    model: str = "modelo.safetensors",
    width: int = 1024,
    height: int = 1024,
    steps: int = 28,
    cfg: float = 7,
    seed: int = -1,
    lora: str | None = None,
    lora_weight: float = 0.8,
    api_url: str = "http://127.0.0.1:7861",
):
    # 1. Selecionar modelo
    requests.post(f"{api_url}/sdapi/v1/options", json={
        "sd_model_checkpoint": model
    })

    # 2. Preparar payload
    payload = {
        "prompt": prompt,
        "negative_prompt": negative_prompt,
        "width": width,
        "height": height,
        "steps": steps,
        "cfg_scale": cfg,
        "seed": seed,
        "batch_size": 1,
    }

    # 3. Adicionar LoRA no prompt (formato: <lora:nome:peso>)
    if lora:
        payload["prompt"] += f", <lora:{lora}:{lora_weight}>"

    # 4. Gerar
    resp = requests.post(f"{api_url}/sdapi/v1/txt2img", json=payload)
    data = resp.json()

    # 5. Salvar imagens
    images = data.get("images", [])
    for i, img_b64 in enumerate(images):
        img_bytes = base64.b64decode(img_b64)
        path = f"output/gen_{seed}_{i}.png"
        Path(path).write_bytes(img_bytes)
        print(f"Salvo: {path}")

    return images

# Uso
generate(
    prompt="1girl, trigger_word, masterpiece, best quality",
    negative_prompt="low quality, bad hands",
    model="pornworksAnimeDesireNSFW_illustrious.safetensors",
    width=896, height=1152,
    steps=28, cfg=5, seed=42,
    lora="meu-personagem", lora_weight=0.8,
)
```

### Com ControlNet via API
```python
def generate_with_controlnet(
    prompt, control_image_path,
    module="canny", model="control_v11p_sd15_canny",
    weight=1.0,
):
    with open(control_image_path, "rb") as f:
        control_b64 = base64.b64encode(f.read()).decode()

    payload = {
        "prompt": prompt,
        "negative_prompt": "low quality",
        "steps": 28,
        "cfg_scale": 7,
        "alwayson_scripts": {
            "controlnet": {
                "args": [{
                    "input_image": control_b64,
                    "module": module,         # canny, openpose, depth, etc.
                    "model": model,
                    "weight": weight,
                    "resize_mode": 1,         # scale to fit
                }]
            }
        }
    }
    resp = requests.post("http://127.0.0.1:7861/sdapi/v1/txt2img", json=payload)
    return resp.json()
```

## Opção 3: ComfyUI API (HTTP)

### Iniciar servidor ComfyUI
```bash
python main.py --port 8188
```

### Script Python
```python
import json
import uuid
import requests
from pathlib import Path

def queue_prompt(workflow: dict, api_url: str = "http://127.0.0.1:8188"):
    """Envia workflow JSON para o ComfyUI e retorna o prompt_id"""
    resp = requests.post(f"{api_url}/prompt", json={"prompt": workflow})
    return resp.json()["prompt_id"]

def wait_for_completion(prompt_id: str, api_url: str = "http://127.0.0.1:8188"):
    """Aguarda a execução terminar e retorna as imagens"""
    import time
    while True:
        resp = requests.get(f"{api_url}/history/{prompt_id}")
        history = resp.json()
        if prompt_id in history:
            outputs = history[prompt_id]["outputs"]
            images = []
            for node_id, node_output in outputs.items():
                for img_data in node_output.get("images", []):
                    img_path = Path(img_data["filename"])
                    if img_path.exists():
                        images.append(img_path)
            return images
        time.sleep(0.5)

# Exemplo de workflow mínimo (txt2img)
workflow = {
    "3": {  # CheckpointLoader
        "class_type": "CheckpointLoaderSimple",
        "inputs": {"ckpt_name": "modelo.safetensors"}
    },
    "4": {  # CLIPTextEncode (positive)
        "class_type": "CLIPTextEncode",
        "inputs": {
            "text": "1girl, trigger_word, masterpiece",
            "clip": ["3", 1],
        }
    },
    "5": {  # CLIPTextEncode (negative)
        "class_type": "CLIPTextEncode",
        "inputs": {
            "text": "low quality, bad hands",
            "clip": ["3", 1],
        }
    },
    "6": {  # EmptyLatentImage
        "class_type": "EmptyLatentImage",
        "inputs": {"width": 1024, "height": 1024, "batch_size": 1}
    },
    "7": {  # KSampler
        "class_type": "KSampler",
        "inputs": {
            "model": ["3", 0],
            "positive": ["4", 0],
            "negative": ["5", 0],
            "latent_image": ["6", 0],
            "seed": 42,
            "steps": 28,
            "cfg": 7,
            "sampler_name": "euler",
            "scheduler": "normal",
            "denoise": 1,
        }
    },
    "8": {  # VAEDecode
        "class_type": "VAEDecode",
        "inputs": {"samples": ["7", 0], "vae": ["3", 2]}
    },
    "9": {  # SaveImage
        "class_type": "SaveImage",
        "inputs": {
            "images": ["8", 0],
            "filename_prefix": "comfy_output"
        }
    },
}

# Executar
pid = queue_prompt(workflow)
images = wait_for_completion(pid)
print(f"Geradas: {images}")
```

## Dicas de Automação
- **Seed fixa**: Use `--seed -1` para aleatório, ou seed fixa para reprodutibilidade
- **Wildcards**: Use `__name__` nos prompts e substitua via script antes de enviar
- **Batch**: Divida em lotes de 4-8 para não estourar VRAM
- **Geração em lote**: Monte um CSV com prompts, leia linha por linha no Python
- **Pós-processamento**: Adicione Hires Fix (upscale 2x) após a geração base

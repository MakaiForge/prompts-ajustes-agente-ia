# Template: Script de Inferência (Python)

## Estrutura Base
```python
#!/usr/bin/env python3
"""
Template de script de inferência para Stable Diffusion.
Suporta: sd-scripts (gen_img), Forge API, ComfyUI API
"""

import argparse
import json
import os
import sys
import time
from pathlib import Path
from typing import Optional

# ─── Config ────────────────────────────────────────────────
DEFAULT_MODEL = "modelo.safetensors"
DEFAULT_OUTPUT = "output"
DEFAULT_STEPS = 28
DEFAULT_CFG = 7
DEFAULT_WIDTH = 1024
DEFAULT_HEIGHT = 1024

# ─── Engine: sd-scripts ───────────────────────────────────
def gen_sd_scripts(
    prompt: str,
    negative_prompt: str = "",
    model: str = DEFAULT_MODEL,
    lora: Optional[str] = None,
    lora_weight: float = 0.8,
    width: int = DEFAULT_WIDTH,
    height: int = DEFAULT_HEIGHT,
    steps: int = DEFAULT_STEPS,
    cfg: float = DEFAULT_CFG,
    seed: int = -1,
    output_dir: str = DEFAULT_OUTPUT,
):
    """Gera imagem via sd-scripts gen_img.py (subprocess)"""
    import subprocess

    cmd = [
        sys.executable, "gen_img.py",
        "--ckpt", model,
        "--prompt", prompt,
        "--negative_prompt", negative_prompt,
        "--W", str(width), "--H", str(height),
        "--steps", str(steps),
        "--scale", str(cfg),
        "--seed", str(seed),
        "--batch_size", "1",
        "--outdir", output_dir,
    ]

    if lora:
        cmd += ["--network_module", "networks.lora"]
        cmd += ["--network_weights", lora]
        cmd += ["--network_mul", str(lora_weight)]

    subprocess.run(cmd, check=True)

# ─── Engine: Forge API ─────────────────────────────────────
def gen_forge(
    prompt: str,
    negative_prompt: str = "",
    model: str = DEFAULT_MODEL,
    lora: Optional[str] = None,
    lora_weight: float = 0.8,
    width: int = DEFAULT_WIDTH,
    height: int = DEFAULT_HEIGHT,
    steps: int = DEFAULT_STEPS,
    cfg: float = DEFAULT_CFG,
    seed: int = -1,
    api_url: str = "http://127.0.0.1:7861",
    output_dir: str = DEFAULT_OUTPUT,
) -> list[Path]:
    """Gera imagem via Forge API HTTP"""
    import requests
    import base64

    # Selecionar modelo
    requests.post(f"{api_url}/sdapi/v1/options", json={
        "sd_model_checkpoint": model
    })

    # Montar prompt com LoRA
    full_prompt = prompt
    if lora:
        full_prompt += f", <lora:{lora}:{lora_weight}>"

    # Chamar API
    resp = requests.post(f"{api_url}/sdapi/v1/txt2img", json={
        "prompt": full_prompt,
        "negative_prompt": negative_prompt,
        "width": width,
        "height": height,
        "steps": steps,
        "cfg_scale": cfg,
        "seed": seed,
        "batch_size": 1,
    })
    data = resp.json()

    # Salvar imagens
    saved = []
    os.makedirs(output_dir, exist_ok=True)
    for i, img_b64 in enumerate(data.get("images", [])):
        path = Path(output_dir) / f"gen_{seed}_{i}.png"
        path.write_bytes(base64.b64decode(img_b64))
        saved.append(path)

    return saved

# ─── Engine: ComfyUI API ──────────────────────────────────
def gen_comfyui(
    prompt: str,
    negative_prompt: str = "",
    model: str = "modelo.safetensors",
    width: int = DEFAULT_WIDTH,
    height: int = DEFAULT_HEIGHT,
    steps: int = DEFAULT_STEPS,
    cfg: float = DEFAULT_CFG,
    seed: int = -1,
    api_url: str = "http://127.0.0.1:8188",
    output_dir: str = DEFAULT_OUTPUT,
) -> list[Path]:
    """Gera imagem via ComfyUI API"""
    import requests

    # Montar workflow
    workflow = {
        "3": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": model}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["3", 1]}},
        "5": {"class_type": "CLIPTextEncode", "inputs": {"text": negative_prompt, "clip": ["3", 1]}},
        "6": {"class_type": "EmptyLatentImage", "inputs": {"width": width, "height": height, "batch_size": 1}},
        "7": {"class_type": "KSampler", "inputs": {
            "model": ["3", 0], "positive": ["4", 0], "negative": ["5", 0],
            "latent_image": ["6", 0], "seed": seed, "steps": steps,
            "cfg": cfg, "sampler_name": "euler", "scheduler": "normal", "denoise": 1,
        }},
        "8": {"class_type": "VAEDecode", "inputs": {"samples": ["7", 0], "vae": ["3", 2]}},
        "9": {"class_type": "SaveImage", "inputs": {"images": ["8", 0], "filename_prefix": "comfy"}},
    }

    # Enviar
    resp = requests.post(f"{api_url}/prompt", json={"prompt": workflow})
    prompt_id = resp.json()["prompt_id"]

    # Aguardar
    while True:
        hist = requests.get(f"{api_url}/history/{prompt_id}").json()
        if prompt_id in hist:
            break
        time.sleep(0.5)

    # Coletar imagens
    saved = []
    for node_id, node_output in hist[prompt_id]["outputs"].items():
        for img in node_output.get("images", []):
            p = Path(img["filename"])
            if p.exists():
                saved.append(p)
    return saved

# ─── CLI ───────────────────────────────────────────────────
def main():
    parser = argparse.ArgumentParser(description="Gerar imagem via Stable Diffusion")
    parser.add_argument("--engine", choices=["sd-scripts", "forge", "comfyui"], default="forge")
    parser.add_argument("--prompt", required=True)
    parser.add_argument("--negative-prompt", default="low quality, bad hands")
    parser.add_argument("--model", default=DEFAULT_MODEL)
    parser.add_argument("--lora")
    parser.add_argument("--lora-weight", type=float, default=0.8)
    parser.add_argument("--width", type=int, default=DEFAULT_WIDTH)
    parser.add_argument("--height", type=int, default=DEFAULT_HEIGHT)
    parser.add_argument("--steps", type=int, default=DEFAULT_STEPS)
    parser.add_argument("--cfg", type=float, default=DEFAULT_CFG)
    parser.add_argument("--seed", type=int, default=-1)
    parser.add_argument("--output-dir", default=DEFAULT_OUTPUT)
    parser.add_argument("--batch", type=int, default=1, help="Número de imagens (varia seed)")
    args = parser.parse_args()

    os.makedirs(args.output_dir, exist_ok=True)

    for i in range(args.batch):
        seed = args.seed if args.seed != -1 else int(time.time() * 1000) % 2**32
        print(f"[{i+1}/{args.batch}] Gerando com seed {seed}...")

        if args.engine == "sd-scripts":
            gen_sd_scripts(
                prompt=args.prompt, negative_prompt=args.negative_prompt,
                model=args.model, lora=args.lora, lora_weight=args.lora_weight,
                width=args.width, height=args.height, steps=args.steps,
                cfg=args.cfg, seed=seed, output_dir=args.output_dir,
            )
        elif args.engine == "forge":
            paths = gen_forge(
                prompt=args.prompt, negative_prompt=args.negative_prompt,
                model=args.model, lora=args.lora, lora_weight=args.lora_weight,
                width=args.width, height=args.height, steps=args.steps,
                cfg=args.cfg, seed=seed, output_dir=args.output_dir,
            )
            for p in paths:
                print(f"  Salvo: {p}")
        elif args.engine == "comfyui":
            paths = gen_comfyui(
                prompt=args.prompt, negative_prompt=args.negative_prompt,
                model=args.model, width=args.width, height=args.height,
                steps=args.steps, cfg=args.cfg, seed=seed, output_dir=args.output_dir,
            )
            for p in paths:
                print(f"  Salvo: {p}")

if __name__ == "__main__":
    main()
```

## Uso
```bash
# Forge (API rodando em localhost:7861)
python gerar.py --engine forge \
    --prompt "1girl, masterpiece" \
    --model "modelo.safetensors" \
    --lora "personagem.safetensors" --lora-weight 0.8 \
    --width 896 --height 1152 \
    --steps 28 --cfg 5 --seed 42 \
    --batch 4

# ComfyUI (API rodando em localhost:8188)
python gerar.py --engine comfyui \
    --prompt "1girl" --steps 20

# sd-scripts (local)
python gerar.py --engine sd-scripts \
    --prompt "1girl" \
    --model "modelo.safetensors"
```

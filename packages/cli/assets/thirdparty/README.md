# Makai — Third-Party Pack (v0.0.1)

Pack de pacotes de terceiros (URLs + manifests + scripts). **MCPs/funções do projeto Makai ficam no binário/build**, não neste pack.

## Estrutura (por distribuição)
```
.
├── README.md
├── STATUS.md
├── catalog.json                 # índice de distros/versões
├── common/                      # notas compartilhadas
├── windows-x64/
│   ├── catalog.json             # catálogo Windows x64
│   ├── python310-venv-mcp-windows-x64.zip  # runtime Python 3.10.11 (base venv layout)
│   ├── build/
│   │   ├── build-python-venv-mcp.cmd
│   │   └── build-python-venv-mcp.ps1
│   └── downloads/               # downloads locais (não versionar)
└── linux-x64/
    ├── catalog.json             # catálogo Linux x64
    └── downloads/
```

## Uso
### Windows (cmd/PowerShell)
```bat
scripts\download-thirdparty.cmd windows-x64\catalog.json windows-x64\downloads
```

### Linux
```bash
bash scripts/download-thirdparty.sh linux-x64/catalog.json linux-x64/downloads
```

## Política
- Só pacotes de terceiros: ffmpeg, VLC, Python runtime, Piper/Whisper/modelos de áudio.
- Sem MCPs do projeto no pack.
- SHA256 obrigatório para itens verificáveis; pendências reais ficam em `STATUS.md`.
- Binários grandes vão em GitHub Release assets; git guarda catálogos/scripts/docs.

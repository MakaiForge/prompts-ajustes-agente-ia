$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$DataHome = if ($env:MAKAICODE_DATA_DIR) { $env:MAKAICODE_DATA_DIR } else { Join-Path $env:LOCALAPPDATA "makai" }
$VenvDir = if ($env:MAKAI_BOOTSTRAP_VENV) { $env:MAKAI_BOOTSTRAP_VENV } else { Join-Path $DataHome "bootstrap\venv" }
$Py = Join-Path $VenvDir "Scripts\python.exe"
if (!(Test-Path $Py)) { $Py = (Get-Command python -ErrorAction SilentlyContinue).Source }
if (!$Py) { Write-Error "python not found"; exit 1 }
Write-Host "== Makai Bootstrap verify =="
Write-Host "root: $Root"
& $Py --version
& $Py (Join-Path $Root "bootstrap\bootstrap.py") detect
& $Py (Join-Path $Root "bootstrap\bootstrap.py") verify-package --path $Root
Write-Host "verify: OK"

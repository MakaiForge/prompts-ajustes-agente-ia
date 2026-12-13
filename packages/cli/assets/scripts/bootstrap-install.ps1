# Makai Bootstrap installer (Windows PowerShell). Category A payload only.
# - no secret capture
# - uses native UAC/elevation only when needed (not for venv)
# - creates isolated Python venv

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$DataHome = if ($env:MAKAICODE_DATA_DIR) { $env:MAKAICODE_DATA_DIR } else { Join-Path $env:LOCALAPPDATA "makai" }
$VenvDir = if ($env:MAKAI_BOOTSTRAP_VENV) { $env:MAKAI_BOOTSTRAP_VENV } else { Join-Path $DataHome "bootstrap\venv" }
$LogDir = Join-Path $DataHome "logs"
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$LogFile = Join-Path $LogDir ("bootstrap-install-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".log")
Start-Transcript -Path $LogFile -Force | Out-Null

try {
  Write-Host "== Makai Bootstrap install =="
  Write-Host "root: $Root"
  Write-Host "data: $DataHome"
  Write-Host "venv: $VenvDir"
  Write-Host "log:  $LogFile"
  Write-Host "system: os=windows arch=$env:PROCESSOR_ARCHITECTURE"

  function Find-Python {
    $py = Get-Command py -ErrorAction SilentlyContinue
    if ($py) { return @("py", "-3") }
    $p3 = Get-Command python3 -ErrorAction SilentlyContinue
    if ($p3) { return @("python3") }
    $p = Get-Command python -ErrorAction SilentlyContinue
    if ($p) { return @("python") }
    return $null
  }

  $pyCmd = Find-Python
  if (-not $pyCmd) {
    Write-Error "Python not found. Install Python 3.x (python.org or winget install Python.Python.3.12) and re-run. No packages were installed automatically."
    exit 5
  }

  $pyDisplay = (& $pyCmd[0] @($pyCmd[1..($pyCmd.Length-1)] + @("--version")) 2>&1)
  Write-Host "python: $pyDisplay"

  $venvPython = Join-Path $VenvDir "Scripts\python.exe"
  if (!(Test-Path $venvPython)) {
    New-Item -ItemType Directory -Force -Path (Split-Path $VenvDir -Parent) | Out-Null
    Write-Host "creating venv: $VenvDir"
    & $pyCmd[0] @($pyCmd[1..($pyCmd.Length-1)] + @("-m","venv",$VenvDir))
  } else {
    Write-Host "venv exists: $VenvDir"
  }

  & $venvPython -m pip install --upgrade pip | Out-Null
  $req = Join-Path $Root "bootstrap\requirements.txt"
  if (Test-Path $req) {
    Write-Host "installing bootstrap python requirements: $req"
    & $venvPython -m pip install -r $req
  } else {
    Write-Host "no bootstrap requirements.txt (ok)"
  }

  $bootstrapPy = Join-Path $Root "bootstrap\bootstrap.py"
  if (Test-Path $bootstrapPy) {
    Write-Host "Verifying package..."
    & $venvPython $bootstrapPy verify-package --path $Root
    Write-Host "Detecting system..."
    & $venvPython $bootstrapPy detect
  }

  Write-Host "Bootstrap install completed (Category A)."
  Write-Host "Next: run 'makai bootstrap status' and 'makai bootstrap external --action plan' to install external dependencies selectively."
}
finally {
  Stop-Transcript | Out-Null
}

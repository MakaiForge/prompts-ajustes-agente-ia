# Makai: prepares Python 3.10+ venv for MCP Python tools (Windows).
# Prefers user/system python/py launcher. Does not install global packages.
$ErrorActionPreference = "Stop"
$Root = $env:MAKAICODE_MCP_PYTHON_ROOT
if (!$Root) { $Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path }
$Venv = Join-Path $Root "venv"
$Data = if ($env:MAKAICODE_DATA_DIR) { $env:MAKAICODE_DATA_DIR } else { Join-Path $env:LOCALAPPDATA "makai" }
$Log = Join-Path $Data "logs\mcp-python-setup.log"
New-Item -ItemType Directory -Force -Path (Split-Path $Log -Parent) | Out-Null

function Log($msg) { $line = "[$(Get-Date -Format o)] $msg"; $line | Tee-Object -FilePath $Log -Append | Out-Host }
function Find-Python {
  if ($env:MAKAICODE_PYTHON310 -and (Test-Path $env:MAKAICODE_PYTHON310)) { return @($env:MAKAICODE_PYTHON310) }
  $uv = Get-Command uv -ErrorAction SilentlyContinue
  if ($uv) {
    try { & uv python install 3.10 --managed-python | Out-Null } catch {}
    try {
      $found = (& uv python find 3.10 --managed-python --system 2>$null | Select-Object -First 1)
      if ($found -and (Test-Path $found.Trim())) { return @($found.Trim()) }
    } catch {}
  }
  $py = Get-Command py -ErrorAction SilentlyContinue
  if ($py) { return @("py","-3.10") }
  $p = Get-Command python -ErrorAction SilentlyContinue
  if ($p) { return @("python") }
  return $null
}

$pyCmd = Find-Python
if (-not $pyCmd) {
  Log "Python 3.10+ not found. Install Python 3.10+ or uv. No system mutation performed."
  exit 127
}

$venvPy = Join-Path $Venv "Scripts\python.exe"
if (!(Test-Path $venvPy)) {
  Log "creating venv at $Venv"
  & $pyCmd[0] @($pyCmd[1..($pyCmd.Length-1)] + @("-m","venv",$Venv))
}
if (!(Test-Path $venvPy)) { Log "venv python missing: $venvPy"; exit 1 }

& $venvPy -m pip install --upgrade pip | Out-Null
$packages = @()
if (Test-Path (Join-Path $Root "gdb-src\pyproject.toml")) { $packages += @("-e", (Join-Path $Root "gdb-src")) } else { $packages += @("gdb-mcp") }
$packages += @("linux-mcp-server")
if (Test-Path (Join-Path $Root "ghidra-src\pyproject.toml")) { $packages += @("-e", (Join-Path $Root "ghidra-src")) }
Log "installing packages: $($packages -join ' ')"
& $venvPy -m pip install @packages
"ok" | Set-Content -Path (Join-Path $Venv ".makai_coder-python-tools") -Encoding utf8
Log "MCP Python ready at $Venv"

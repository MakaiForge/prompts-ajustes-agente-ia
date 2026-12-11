param(
  [string]$PythonTools = ""
)

$ErrorActionPreference = "Stop"

$Root = if ($env:MAKAICODE_MCP_PYTHON_ROOT) { $env:MAKAICODE_MCP_PYTHON_ROOT } else { Join-Path (Join-Path $env:LOCALAPPDATA "makai") "mcps/mcp-python" }
$Venv = Join-Path $Root "venv"
$Data = if ($env:MAKAICODE_DATA_DIR) { $env:MAKAICODE_DATA_DIR } else { Join-Path $env:LOCALAPPDATA "makai" }
$PythonExe = Join-Path $Venv "Scripts/python.exe"

$env:UV_PYTHON_INSTALL_DIR = if ($env:UV_PYTHON_INSTALL_DIR) { $env:UV_PYTHON_INSTALL_DIR } else { Join-Path $Data "python/runtimes" }
$env:UV_CACHE_DIR = if ($env:UV_CACHE_DIR) { $env:UV_CACHE_DIR } else { Join-Path $Data "python/cache" }
New-Item -ItemType Directory -Force -Path $env:UV_PYTHON_INSTALL_DIR, $env:UV_CACHE_DIR, $Root | Out-Null

function Find-Uv {
  if ($env:MAKAICODE_UV -and (Test-Path $env:MAKAICODE_UV)) { return $env:MAKAICODE_UV }
  $cmd = Get-Command uv -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  foreach ($p in @((Join-Path $env:USERPROFILE ".local/bin/uv.exe"), (Join-Path $env:USERPROFILE ".cargo/bin/uv.exe"))) {
    if (Test-Path $p) { return $p }
  }
  return $null
}

$Uv = Find-Uv
if (-not $Uv) { throw "MCP Python: uv nao encontrado. Instale o componente uv (bootstrap) ou defina MAKAICODE_UV." }

$versionOk = $false
if (Test-Path $PythonExe) {
  $v = & $PythonExe -c "import sys; print(sys.version_info[0], sys.version_info[1])" 2>$null
  if ($v -match "3\s+10") { $versionOk = $true }
}
if ($versionOk -and (Test-Path (Join-Path $Venv ".makai_coder-python-tools"))) { exit 0 }

if (Test-Path $Venv) { Remove-Item -Recurse -Force $Venv }

$py310 = & $Uv python find 3.10 --managed-python --system 2>$null
if (-not $py310) { $py310 = & $Uv python find 3.10 2>$null }
if (-not $py310) {
  & $Uv python install 3.10 --managed-python | Out-Null
  $py310 = & $Uv python find 3.10 --managed-python --system 2>$null
}
if (-not $py310) { throw "MCP Python: CPython 3.10 portatil nao encontrado; instale via uv." }

& $Uv venv --python $py310 $Venv
if (-not (Test-Path $PythonExe)) { throw "MCP Python: falha ao criar venv em $Venv" }

$verify = & $PythonExe -c "import sys; assert sys.version_info[:2] == (3, 10), sys.version" 2>&1
if ($LASTEXITCODE -ne 0) { Remove-Item -Recurse -Force $Venv; throw "MCP Python: venv criado nao e 3.10" }

$packages = @("gdb-mcp", "linux-mcp-server")
$ghidraSrc = Join-Path $Root "ghidra-src/pyproject.toml"
if (Test-Path $ghidraSrc) { $packages += @("-e", (Join-Path $Root "ghidra-src")) }
$gdbSrc = Join-Path $Root "gdb-src/pyproject.toml"
if (Test-Path $gdbSrc) { $packages += @("-e", (Join-Path $Root "gdb-src")) } else { $packages = @("gdb-mcp", "linux-mcp-server") }

& $Uv pip install --python $PythonExe @packages
New-Item -ItemType File -Force -Path (Join-Path $Venv ".makai_coder-python-tools") | Out-Null
Write-Host "MCP Python 3.10 pronto em $Venv (python=$py310, uv=$Uv)"

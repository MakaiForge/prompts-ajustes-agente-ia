# Build python310-venv-mcp-windows-x64.zip (Windows x64, Python 3.10.11)
# Uso: powershell -ExecutionPolicy Bypass -File .\build-python-venv-mcp.ps1
# Saída: ..\python310-venv-mcp-windows-x64.zip
$ErrorActionPreference = "Stop"
$PyVer = "3.10.11"
$PyUrl = "https://www.python.org/ftp/python/$PyVer/python-$PyVer-embed-amd64.zip"
$PySha = "608619f8619075629c9c69f361352a0da6ed7e62f83a0e19c63e0ea32eb7629d"
$Root = Split-Path -Parent $PSScriptRoot
$Work = Join-Path $Root "downloads\_build_python_venv"
$Zip  = Join-Path $Root "python310-venv-mcp-windows-x64.zip"
$Embed = Join-Path $Work "python-$PyVer-embed-amd64.zip"
$Stage = Join-Path $Work "stage"

New-Item -ItemType Directory -Force -Path $Work | Out-Null
if (Test-Path $Stage) { Remove-Item -Recurse -Force $Stage }
New-Item -ItemType Directory -Force -Path (Join-Path $Stage "Scripts") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $Stage "Lib\site-packages") | Out-Null

if (-not (Test-Path $Embed)) {
  Write-Host "DL $PyUrl"
  Invoke-WebRequest -Uri $PyUrl -OutFile $Embed -UseBasicParsing
}
$h = (Get-FileHash -LiteralPath $Embed -Algorithm SHA256).Hash.ToLower()
if ($h -ne $PySha) { throw "SHA256 mismatch python embed: $h != $PySha" }
Write-Host "SHA256 OK python embed"

Expand-Archive -Force -LiteralPath $Embed -DestinationPath (Join-Path $Stage "Scripts")

# Habilita import site (necessário para pip/site-packages no embeddable)
$pth = Join-Path $Stage "Scripts\python310._pth"
if (Test-Path $pth) {
  $c = Get-Content -Raw -LiteralPath $pth
  if ($c -notmatch "(?m)^import site\s*$") { $c = $c + "`r`nimport site`r`n" }
  Set-Content -LiteralPath $pth -Value $c -NoNewline
}

@"
home = .
include-system-site-packages = false
version = $PyVer
"@ | Set-Content -LiteralPath (Join-Path $Stage "pyvenv.cfg") -NoNewline

# Bootstrap pip + deps MCP (best-effort; não falha o runtime base)
$py = Join-Path $Stage "Scripts\python.exe"
$getpip = Join-Path $Work "get-pip.py"
try {
  if (-not (Test-Path $getpip)) { Invoke-WebRequest -Uri "https://bootstrap.pypa.io/get-pip.py" -OutFile $getpip -UseBasicParsing }
  & $py $getpip --no-warn-script-location
  & $py -m pip install --no-warn-script-location --upgrade pip
  # pacotes MCP usados pelo runtime (instale os que existirem no seu ambiente)
  & $py -m pip install --no-warn-script-location "gdb-mcp" "linux-mcp-server" 2>$null
} catch {
  Write-Warning "pip/deps MCP não instalados completamente: $($_.Exception.Message). O runtime base (python 3.10.11) foi criado."
}

# Confirma versão
$ver = & $py -c "import sys; print('.'.join(map(str,sys.version_info[:3])))"
if ($ver.Trim() -ne $PyVer) { throw "versão inesperada: $ver" }
Write-Host "Python OK: $ver"

if (Test-Path $Zip) { Remove-Item -Force $Zip }
Compress-Archive -Path (Join-Path $Stage "*") -DestinationPath $Zip -Force
$zh = (Get-FileHash -LiteralPath $Zip -Algorithm SHA256).Hash.ToLower()
Write-Host "ZIP: $Zip"
Write-Host "SHA256: $zh"

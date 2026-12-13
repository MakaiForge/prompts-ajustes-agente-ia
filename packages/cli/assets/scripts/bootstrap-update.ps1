param(
  [Parameter(Mandatory=$true)][string]$Package,
  [Parameter(Mandatory=$true)][string]$Target,
  [string]$Sha256
)
$ErrorActionPreference = "Stop"
if (!(Test-Path $Package)) { Write-Error "package not found: $Package"; exit 3 }
Write-Host "== Makai Bootstrap update =="
Write-Host "package: $Package"
Write-Host "target:  $Target"
if ($Sha256) {
  $got = (Get-FileHash -Algorithm SHA256 $Package).Hash.ToLower()
  Write-Host "sha256 expected: $($Sha256.ToLower())"
  Write-Host "sha256 got:      $got"
  if ($got -ne $Sha256.ToLower()) { Write-Error "SHA256 mismatch"; exit 4 }
}
$tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("makai-bootstrap-" + [Guid]::NewGuid().ToString("n"))
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
try {
  Expand-Archive -Path $Package -DestinationPath (Join-Path $tmp "extract") -Force
  $extract = Join-Path $tmp "extract"
  $entries = @(Get-ChildItem -Path $extract)
  $src = if ($entries.Count -eq 1 -and $entries[0].PSIsContainer) { $entries[0].FullName } else { $extract }
  $parent = Split-Path $Target -Parent
  if ($parent) { New-Item -ItemType Directory -Force -Path $parent | Out-Null }
  $backup = "$Target.backup-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
  $staging = "$Target.staging"
  if (Test-Path $staging) { Remove-Item -Recurse -Force $staging }
  Copy-Item -Recurse -Force $src $staging
  if (Test-Path $Target) {
    Write-Host "backup: $backup"
    Move-Item -Force $Target $backup
  }
  Move-Item -Force $staging $Target
  Write-Host "update applied: $Target"
  Write-Host "backup: $backup"
  Write-Host "verify: & '$Target\scripts\bootstrap-verify.ps1'"
}
finally {
  if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
}

@echo off
setlocal enabledelayedexpansion
REM Baixa pacotes de terceiros listados em um catálogo JSON (Windows).
REM Uso: download-thirdparty.cmd <catalog.json> <dest-dir>
set "CATALOG=%~1"
set "DEST=%~2"
if "%CATALOG%"=="" (echo usage: download-thirdparty.cmd catalog.json dest-dir & exit /b 2)
if "%DEST%"=="" (echo usage: download-thirdparty.cmd catalog.json dest-dir & exit /b 2)
if not exist "%DEST%" mkdir "%DEST%"
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$c = Get-Content -Raw -LiteralPath '%CATALOG%' | ConvertFrom-Json; ^
   foreach($p in $c.packages){ ^
     $url=$p.url; if(-not $url -or $url -like 'TODO*'){ Write-Host \"SKIP $($p.id)\"; continue }; ^
     $name = Split-Path -Leaf ([uri]$url).AbsolutePath; if(-not $name){ $name = $p.id + '.bin' }; ^
     $dir = Join-Path '%DEST%' $p.id; New-Item -ItemType Directory -Force -Path $dir | Out-Null; ^
     $out = Join-Path $dir $name; ^
     if(Test-Path -LiteralPath $out){ ^
       $sha=$p.sha256; if($sha -and $sha -notlike 'TODO*'){ $h=(Get-FileHash -LiteralPath $out -Algorithm SHA256).Hash.ToLower(); if($h -eq $sha.ToLower()){ Write-Host \"OK $($p.id) (cached)\"; continue } } else { Write-Host \"OK $($p.id) (cached,no-sha)\"; continue } ^
     }; ^
     Write-Host \"DL $($p.id) $url\"; ^
     Invoke-WebRequest -Uri $url -OutFile $out -UseBasicParsing; ^
     $sha=$p.sha256; if($sha -and $sha -notlike 'TODO*'){ $h=(Get-FileHash -LiteralPath $out -Algorithm SHA256).Hash.ToLower(); if($h -ne $sha.ToLower()){ throw \"SHA256 mismatch for $($p.id): $h != $sha\" }; Write-Host \"SHA OK $($p.id)\" } ^
   }; Write-Host 'DONE'"
exit /b %ERRORLEVEL%

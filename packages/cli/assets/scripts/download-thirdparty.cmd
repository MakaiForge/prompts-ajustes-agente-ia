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
  "$ErrorActionPreference='Stop'; ^
   function Dl($url,$out,$sha,$label){ ^
     if(-not $url -or $url -like 'TODO*'){ Write-Host \"SKIP $label (url ausente/TODO)\"; return }; ^
     $dir = Split-Path -Parent $out; if(-not (Test-Path -LiteralPath $dir)){ New-Item -ItemType Directory -Force -Path $dir | Out-Null }; ^
     if(Test-Path -LiteralPath $out){ ^
       if($sha -and $sha -notlike 'TODO*' -and $sha -notlike 'RELEASE_FILL_REQUIRED*'){ $h=(Get-FileHash -LiteralPath $out -Algorithm SHA256).Hash.ToLower(); if($h -eq $sha.ToLower()){ Write-Host \"OK $label (cached)\"; return } } else { Write-Host \"OK $label (cached,no-sha)\"; return } ^
     }; ^
     Write-Host \"DL $label $url\"; ^
     Invoke-WebRequest -Uri $url -OutFile $out -UseBasicParsing; ^
     if($sha -and $sha -notlike 'TODO*' -and $sha -notlike 'RELEASE_FILL_REQUIRED*'){ $h=(Get-FileHash -LiteralPath $out -Algorithm SHA256).Hash.ToLower(); if($h -ne $sha.ToLower()){ throw \"SHA256 mismatch for $label: $h != $sha\" }; Write-Host \"SHA OK $label\" } ^
   }; ^
   $c = Get-Content -Raw -LiteralPath '%CATALOG%' | ConvertFrom-Json; ^
   foreach($p in $c.packages){ ^
     $pid=$p.id; ^
     if($p.files){ foreach($f in $p.files){ $name = Split-Path -Leaf ([uri]$f.url).AbsolutePath; if(-not $name){ $name='file.bin' }; $out = Join-Path (Join-Path '%DEST%' $pid) $name; Dl $f.url $out $f.sha256 \"$pid:$($f.dest)\" }; continue }; ^
     $url=$p.url; if(-not $url -or $url -like 'TODO*'){ Write-Host \"SKIP $pid\"; continue }; ^
     $name = Split-Path -Leaf ([uri]$url).AbsolutePath; if(-not $name){ $name = $pid + '.bin' }; ^
     $out = Join-Path (Join-Path '%DEST%' $pid) $name; Dl $url $out $p.sha256 $pid ^
   }; Write-Host 'DONE'"
exit /b %ERRORLEVEL%

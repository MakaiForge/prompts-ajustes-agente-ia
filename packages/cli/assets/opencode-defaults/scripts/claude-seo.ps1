# Windows launcher for the Makai SEO runtime. Same role as the bash "claude-seo":
# it finds a supported Python and hands off to the sibling runtime.py, which
# builds and uses an isolated environment. No absolute machine path is used.
$ErrorActionPreference = 'Stop'
$LauncherDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$Runtime = Join-Path $LauncherDir 'runtime.py'

if (-not (Test-Path -LiteralPath $Runtime)) {
    Write-Error 'SEO runtime is missing. Reinstall Makai.'
    exit 2
}

# Supported range; runtime.py (MIN_PYTHON, MAX_PYTHON) is the source of truth.
$MinMinor = 11
$MaxMinor = 14

function Get-PythonVersion([string]$Exe, [string[]]$Args) {
    try {
        $out = & $Exe @Args -c "import sys; print('%d.%d' % sys.version_info[:2])" 2>$null
        if ($LASTEXITCODE -eq 0 -and $out) { return ($out -join '').Trim() }
    } catch {}
    return $null
}

function Test-InRange([string]$Version) {
    if (-not $Version -or $Version -notmatch '^3\.(\d+)$') { return $false }
    $minor = [int]$Matches[1]
    return ($minor -ge $MinMinor -and $minor -le $MaxMinor)
}

$range = "3.$MinMinor to 3.$MaxMinor"

if ($env:CLAUDE_SEO_PYTHON) {
    $found = Get-PythonVersion $env:CLAUDE_SEO_PYTHON @()
    if (Test-InRange $found) { & $env:CLAUDE_SEO_PYTHON $Runtime @args; exit $LASTEXITCODE }
    Write-Error "CLAUDE_SEO_PYTHON must be Python $range. Found $found at $env:CLAUDE_SEO_PYTHON."
    exit 2
}

$candidates = @()
$py = Get-Command py -ErrorAction SilentlyContinue
if ($py) { $candidates += , @('py', @('-3')) }
foreach ($name in @('python3', 'python')) {
    if (Get-Command $name -ErrorAction SilentlyContinue) { $candidates += , @($name, @()) }
}
for ($minor = $MaxMinor; $minor -ge $MinMinor; $minor--) {
    foreach ($name in @("py", "python3.$minor")) {
        if (Get-Command $name -ErrorAction SilentlyContinue) {
            $args = if ($name -eq 'py') { @("-3.$minor") } else { @() }
            $candidates += , @($name, $args)
        }
    }
}

$seen = @()
foreach ($candidate in $candidates) {
    $exe = $candidate[0]
    $exeArgs = $candidate[1]
    $version = Get-PythonVersion $exe $exeArgs
    if (Test-InRange $version) { & $exe @exeArgs $Runtime @args; exit $LASTEXITCODE }
    if ($version) { $seen += "$version ($exe $($exeArgs -join ' '))" }
}

Write-Error "SEO needs Python $range. Found: $(if ($seen) { $seen -join ', ' } else { 'no Python' }). Install Python 3.$MaxMinor from python.org or set CLAUDE_SEO_PYTHON."
exit 2

@echo off
rem Windows launcher for the Makai SEO runtime: hands off to claude-seo.ps1,
rem which finds a supported Python and runs the sibling runtime.py.
setlocal
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0claude-seo.ps1" %*
exit /b %ERRORLEVEL%

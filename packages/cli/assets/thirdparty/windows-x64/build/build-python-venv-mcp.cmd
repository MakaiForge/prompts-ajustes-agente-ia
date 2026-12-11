@echo off
setlocal
REM Build python310-venv-mcp-windows-x64.zip (wrapper)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0build-python-venv-mcp.ps1" %*
exit /b %ERRORLEVEL%

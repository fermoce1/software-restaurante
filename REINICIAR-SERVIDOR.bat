@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  REINICIAR SERVIDOR SANMY TPV
echo  =============================
echo.

set "NODE_EXE="
if exist "%~dp0runtime\node\node.exe" (
    set "NODE_EXE=%~dp0runtime\node\node.exe"
) else if exist "C:\Program Files\nodejs\node.exe" (
    set "NODE_EXE=C:\Program Files\nodejs\node.exe"
)

if not defined NODE_EXE (
    echo  Node.js no encontrado.
    pause
    exit /b 1
)

echo  Cerrando servidor anterior en puerto 3000...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }"
timeout /t 2 /nobreak >nul

echo  Iniciando servidor nuevo...
start "Sanmy TPV Servidor" /MIN "%NODE_EXE%" server.js
timeout /t 3 /nobreak >nul

powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $h = Invoke-RestMethod -Uri 'http://localhost:3000/api/health' -TimeoutSec 5; Write-Host '  OK - Servidor activo' } catch { Write-Host '  ERROR: No se pudo conectar al servidor.' }"

echo.
pause

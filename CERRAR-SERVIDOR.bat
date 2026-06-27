@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  SANMY TPV — Cerrar servidor
echo  ===========================
echo.

set "FOUND=0"
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3000" ^| findstr "LISTENING"') do (
    set "FOUND=1"
    echo  Deteniendo proceso PID %%a ...
    taskkill /PID %%a /F >nul 2>&1
)

if "!FOUND!"=="0" (
    echo  No hay servidor activo en el puerto 3000.
) else (
    echo  Servidor detenido.
)

if exist "sanmy-servidor.pid" del /f /q "sanmy-servidor.pid" >nul 2>&1

echo.
pause

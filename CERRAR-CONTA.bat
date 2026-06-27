@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  SANMY CONTA — Cerrar servidor
echo  =============================
echo.

set "FOUND=0"
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3010" ^| findstr "LISTENING"') do (
    set "FOUND=1"
    echo  Deteniendo proceso PID %%a ...
    taskkill /PID %%a /F >nul 2>&1
)

if "!FOUND!"=="0" (
    echo  No hay servidor activo en el puerto 3010.
) else (
    echo  Servidor Sanmy Conta detenido.
)

if exist "sanmy-conta-servidor.pid" del /f /q "sanmy-conta-servidor.pid" >nul 2>&1

echo.
pause

@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "NODE_EXE="
if exist "%~dp0..\runtime\node\node.exe" (
    set "NODE_EXE=%~dp0..\runtime\node\node.exe"
) else if exist "C:\Program Files\nodejs\node.exe" (
    set "NODE_EXE=C:\Program Files\nodejs\node.exe"
)

if not defined NODE_EXE (
    where node >nul 2>&1
    if not errorlevel 1 (
        for /f "delims=" %%i in ('where node 2^>nul') do (
            if not defined NODE_EXE set "NODE_EXE=%%i"
        )
    )
)

if not defined NODE_EXE (
    echo  ERROR: Node.js no instalado.
    echo  https://nodejs.org
    pause
    exit /b 1
)

title Sanmy TPV Servidor
color 0A
cls
echo.
echo   ==========================================
echo     SANMY TPV — SERVIDOR
echo     NO CIERRE ESTA VENTANA
echo   ==========================================
echo.
echo   Carpeta: %~dp0..
echo.

cd /d "%~dp0.."

if not exist "node_modules\express" (
    echo   Instalando dependencias...
    call npm install --no-fund --no-audit
    echo.
)

"%NODE_EXE%" server.js

echo.
echo   ------------------------------------------
echo   El servidor se detuvo o hubo un error.
echo   ------------------------------------------
pause

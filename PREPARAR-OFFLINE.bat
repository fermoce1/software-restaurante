@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  PREPARAR TRABAJO SIN INTERNET
echo  =============================
echo.
echo  Descarga Node portable, npm y imagenes locales.
echo  Ejecute esto UNA VEZ con internet antes de desconectarse.
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\preparar-offline.ps1"
if errorlevel 1 (
    echo.
    echo  ERROR en la preparacion. Revise la conexion a internet.
    pause
    exit /b 1
)

echo.
pause

@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  SANMY TPV — Crear icono en el escritorio
echo  ========================================
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\crear-acceso-directo.ps1"

if errorlevel 1 (
    echo.
    echo  Error al crear el acceso directo.
    pause
    exit /b 1
)

echo.
echo  Listo. Busque en el escritorio: Sanmy Restaurante TPV
echo.
pause

@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo  Creando icono Sanmy Conta en el escritorio...
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\crear-acceso-directo-conta.ps1" -InstallDir "%~dp0"
echo.
pause

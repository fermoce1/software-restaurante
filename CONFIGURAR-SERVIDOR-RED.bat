@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  SANMY TPV — Configurar PC como servidor de red
echo  ==============================================
echo.

call "%~dp0PERMITIR-RED-FIREWALL.bat" silent
if errorlevel 1 exit /b 1

echo.
echo  Iniciando servidor Sanmy...
echo.

call "%~dp0ABRIR-SISTEMA.bat"

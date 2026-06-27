@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo  Empaquetando Sanmy Conta para instalar en otras PCs...
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\empaquetar-conta.ps1"
echo.
pause

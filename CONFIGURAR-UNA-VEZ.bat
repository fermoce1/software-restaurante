@echo off
chcp 65001 >nul 2>&1
cd /d "%~dp0"

echo.
echo  CONFIGURAR UNA SOLA VEZ (administrador)
echo  =======================================
echo  Ejecute esto solo la primera vez en la PC caja.
echo.

net session >nul 2>&1
if errorlevel 1 (
    powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b 0
)

call "%~dp0PERMITIR-RED-FIREWALL.bat" silent
call "%~dp0FIREWALL-CELULAR-EXTRA.bat"

powershell -NoProfile -Command "Get-NetConnectionProfile | Where-Object { $_.IPv4Connectivity -eq 'Internet' } | ForEach-Object { Set-NetConnectionProfile -InterfaceIndex $_.InterfaceIndex -NetworkCategory Private }"

echo.
echo  LISTO. Ya no necesita repetir esto.
echo  Cada dia use: SANMY-CELULAR-FACIL.bat
echo.
pause

@echo off
chcp 65001 >nul 2>&1
cd /d "%~dp0"

echo.
echo  SANMY TPV - IP para celular / tablet
echo  ====================================
echo.

set "PORT=3000"

echo  RED DEL ROUTER (Wi-Fi normal):
powershell -NoProfile -Command "Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -like '192.168.*' } | ForEach-Object { Write-Host ('  http://' + $_.IPAddress + ':%PORT%/') }"

echo.
echo  HOTSPOT DE ESTA PC (si el router bloquea):
powershell -NoProfile -Command "Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -match '^192\.168\.(137|173)\.' } | ForEach-Object { Write-Host ('  http://' + $_.IPAddress + ':%PORT%/  ^<-- celular en hotspot') }; if (-not (Get-NetIPAddress -AddressFamily IPv4 -EA SilentlyContinue | Where-Object { $_.IPAddress -match '^192\.168\.(137|173)\.' })) { Write-Host '  (Hotspot apagado - active en Configuracion ^> Zona con cobertura)' }"

echo.
echo  Esta PC: http://localhost:%PORT%/
echo.
echo  Si el celular NO abre con 192.168.1.x:
echo    Ejecute CONECTAR-CELULAR.bat
echo.
pause

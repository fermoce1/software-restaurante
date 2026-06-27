@echo off
chcp 65001 >nul 2>&1
cd /d "%~dp0"
title Sanmy - Celular SIN hotspot de PC
color 0B
cls

echo.
echo  =========================================================
echo   NO PUEDE CONECTAR AL HOTSPOT DE LA PC?
echo   Use el HOTSPOT DEL CELULAR (mas facil)
echo  =========================================================
echo.
echo  Muchas PCs no permiten hotspot si ya usan Wi-Fi.
echo  Esta forma SI funciona casi siempre.
echo.
echo  ---------------------------------------------------------
echo   PASO 1 - En el CELULAR
echo  ---------------------------------------------------------
echo    Ajustes -^> Conexion / Red -^> Zona Wi-Fi portatil
echo    ACTIVAR (ON)
echo    Anote la CLAVE Wi-Fi
echo.
echo  ---------------------------------------------------------
echo   PASO 2 - En esta PC
echo  ---------------------------------------------------------
echo    Desconecte Wi-Fi de la PC si hace falta
echo    Conecte esta PC al Wi-Fi del CELULAR
echo    (icono Wi-Fi abajo a la derecha en Windows)
echo.
pause

echo.
echo  ---------------------------------------------------------
echo   PASO 3 - Servidor Sanmy
echo  ---------------------------------------------------------
netstat -ano | findstr ":3000.*LISTENING" >nul
if errorlevel 1 (
    echo  Iniciando servidor...
    start "" "%~dp0INICIAR-SERVIDOR.bat"
    timeout /t 5 >nul
) else (
    echo  [OK] Servidor activo
)

echo.
echo  ---------------------------------------------------------
echo   PASO 4 - URL para el CELULAR
echo  ---------------------------------------------------------
echo  Cuando la PC este conectada al Wi-Fi del celular:
echo.

powershell -NoProfile -Command "$ip = Get-NetIPAddress -AddressFamily IPv4 -EA SilentlyContinue | Where-Object { $_.IPAddress -match '^192\.168\.(43|137|173|88)\.' -or ($_.IPAddress -like '192.168.*' -and $_.IPAddress -notlike '192.168.1.*') } | Select-Object -First 1 -ExpandProperty IPAddress; if (-not $ip) { $ip = (Get-NetIPAddress -AddressFamily IPv4 -EA SilentlyContinue | Where-Object { $_.IPAddress -like '192.168.*' -and $_.IPAddress -notlike '169.254.*' } | Select-Object -First 1 -ExpandProperty IPAddress) }; if ($ip) { Write-Host ''; Write-Host '  EN EL CELULAR (Chrome):' -ForegroundColor Green; Write-Host ('  http://' + $ip + ':3000/') -ForegroundColor Green; Write-Host ''; Set-Content -Path '%~dp0sanmy-terminal-ip.txt' -Value $ip -Encoding ASCII } else { Write-Host '  Aun no hay IP. Conecte la PC al Wi-Fi del celular y vuelva a ejecutar este archivo.' }"

echo.
echo  ---------------------------------------------------------
echo   PASO 5 - Probar
echo  ---------------------------------------------------------
echo  En Chrome del CELULAR abra la URL de arriba.
echo  NO hace falta QR. NO hace falta hotspot de la PC.
echo.
echo  Si funciona: ejecute MOSTRAR-QR-TERMINAL.bat para generar QR
echo  con esa IP nueva.
echo.
pause

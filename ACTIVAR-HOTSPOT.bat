@echo off
chcp 65001 >nul 2>&1
cd /d "%~dp0"
title Activar Hotspot - Sanmy TPV
color 0E
cls

echo.
echo  =============================================
echo   PASO 1 - Encienda el servidor (si no esta ON)
echo  =============================================
echo.
netstat -ano | findstr ":3000.*LISTENING" >nul
if errorlevel 1 (
    echo  Servidor APAGADO. Abriendo INICIAR-SERVIDOR.bat ...
    start "" "%~dp0INICIAR-SERVIDOR.bat"
    timeout /t 3 >nul
) else (
    echo  [OK] Servidor ya activo
)

echo.
echo  =============================================
echo   PASO 2 - ACTIVE EL HOTSPOT (obligatorio)
echo  =============================================
echo.
echo  Se abrira Configuracion de Windows.
echo.
echo  Haga clic en el interruptor para ACTIVAR:
echo    "Zona con cobertura inalambrica movil"
echo.
echo  Anote el NOMBRE de la red y la CLAVE.
echo.
pause

start ms-settings:network-mobilehotspot

echo.
echo  =============================================
echo   PASO 3 - Conecte el CELULAR
echo  =============================================
echo.
echo  En el celular:
echo    - Datos moviles OFF
echo    - Wi-Fi ON
echo    - Conectese al Wi-Fi del hotspot de ESTA PC
echo.
echo  Cuando el celular este conectado, pulse una tecla...
pause >nul

echo.
echo  =============================================
echo   PASO 4 - URL para el celular
echo  =============================================
echo.

powershell -NoProfile -Command "$found=$false; Get-NetIPAddress -AddressFamily IPv4 -EA SilentlyContinue | Where-Object { $_.IPAddress -match '^192\.168\.(137|173|43)\.' } | ForEach-Object { Write-Host ''; Write-Host '  USE ESTA URL EN EL CELULAR:' -ForegroundColor Green; Write-Host ('  http://' + $_.IPAddress + ':3000/') -ForegroundColor Green; Write-Host ''; Write-Host '  Prueba:' ('http://' + $_.IPAddress + ':3000/test-celular.html'); $found=$true }; if (-not $found) { Write-Host '  Hotspot aun no detectado.'; Write-Host '  Pruebe en el celular:'; Write-Host '  http://192.168.137.1:3000/'; Write-Host '  http://192.168.43.1:3000/' }"

echo.
echo  =============================================
echo   PASO 5 - QR (opcional)
echo  =============================================
echo.
echo  Ejecute MOSTRAR-QR-TERMINAL.bat con la IP del hotspot
echo.
pause

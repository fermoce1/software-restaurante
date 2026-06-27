@echo off
chcp 65001 >nul 2>&1
cd /d "%~dp0"

echo.
echo  SANMY TPV - Conectar CELULAR (solucion segura)
echo  ===============================================
echo.
echo  Si http://192.168.1.37:3000 no abre en el celular,
echo  el router probablemente bloquea dispositivos entre si.
echo.
echo  SOLUCION: conectar el celular al HOTSPOT de esta PC.
echo.

netstat -ano | findstr ":3000.*LISTENING" >nul
if errorlevel 1 (
    echo  Primero ejecute INICIAR-SERVIDOR.bat
    echo.
    pause
    exit /b 1
)

echo  PASO 1 - En ESTA PC (Windows 11/10):
echo    - Tecla Windows + I  (Configuracion)
echo    - Red e Internet
echo    - Zona con cobertura inalambrica movil  (o Hotspot)
echo    - ACTIVAR
echo    - Anote el nombre de la red y la clave
echo.
echo  PASO 2 - En el CELULAR:
echo    - Wi-Fi ON, datos moviles OFF
echo    - Conectese al WiFi del hotspot de esta PC
echo.
echo  PASO 3 - URL en el celular (Chrome):
echo.

set "HOTSPOT_IP="
for /f "delims=" %%i in ('powershell -NoProfile -Command "Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -match '^192\.168\.(137|173)\.' } | Select-Object -First 1 -ExpandProperty IPAddress"') do set "HOTSPOT_IP=%%i"

if defined HOTSPOT_IP (
    echo       http://%HOTSPOT_IP%:3000/
    echo.
    echo %HOTSPOT_IP%> "%~dp0sanmy-terminal-ip.txt"
    echo  IP guardada para el QR: %HOTSPOT_IP%
) else (
    echo       http://192.168.137.1:3000/
    echo.
    echo  (Si no funciona, pruebe tambien 192.168.137.1)
    echo 192.168.137.1> "%~dp0sanmy-terminal-ip.txt"
)

echo.
echo  Prueba rapida en celular:
echo       http://192.168.137.1:3000/test-celular.html
echo.
echo  PASO 4 - QR actualizado:
echo    Ejecute MOSTRAR-QR-TERMINAL.bat y escanee de nuevo.
echo.
echo  --- Si prefiere usar el router (sin hotspot) ---
echo    Entre al router (192.168.1.1) y DESACTIVE:
echo    "Aislamiento AP" / "AP Isolation" / "Aislamiento cliente"
echo    Luego use: http://192.168.1.37:3000
echo.
pause

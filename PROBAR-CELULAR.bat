@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  SANMY TPV — Probar conexion desde celular
echo  =========================================
echo.

net session >nul 2>&1
if errorlevel 1 (
    echo  AVISO: Ejecute como Administrador para ver el firewall completo.
    echo  Clic derecho en este archivo -^> Ejecutar como administrador
    echo.
)

echo  [1] Servidor en puerto 3000:
netstat -ano | findstr ":3000.*LISTENING"
if errorlevel 1 (
    echo       NO — Ejecute INICIAR-SERVIDOR.bat primero
) else (
    echo       SI — Servidor activo
)

echo.
echo  [2] Respuesta local:
powershell -NoProfile -Command "try { $r=Invoke-WebRequest 'http://127.0.0.1:3000/api/health' -UseBasicParsing -TimeoutSec 3; Write-Host '       SI —' $r.Content } catch { Write-Host '       NO — Servidor no responde' }"

echo.
echo  [3] IP para el celular (use la 192.168.x.x):
powershell -NoProfile -Command "Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -like '192.168.*' } | ForEach-Object { Write-Host ('       http://' + $_.IPAddress + ':3000/') }"

echo.
echo  [4] Firewall puerto 3000:
netsh advfirewall firewall show rule name="Sanmy TPV Servidor (TCP 3000 entrada)" >nul 2>&1
if errorlevel 1 (
    echo       NO CONFIGURADO — Este es el problema mas comun.
    echo.
    echo  SOLUCION: Clic derecho en PERMITIR-RED-FIREWALL.bat
    echo            -^> Ejecutar como administrador
    echo.
) else (
    echo       SI — Regla activa
)

echo.
echo  En el CELULAR:
echo    - Misma Wi-Fi que la PC (no datos 4G)
echo    - Chrome: http://192.168.1.37:3000  (cambie la IP si es otra)
echo.
pause

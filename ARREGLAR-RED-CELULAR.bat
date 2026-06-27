@echo off
chcp 65001 >nul 2>&1
cd /d "%~dp0"

echo.
echo  SANMY TPV - Arreglar red para celular / tablet
echo  ===============================================
echo.

net session >nul 2>&1
if errorlevel 1 (
    echo  Clic DERECHO en este archivo -^> Ejecutar como administrador
    echo.
    powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b 0
)

echo  [1/4] Wi-Fi como red PRIVADA (Windows bloquea menos)...
powershell -NoProfile -Command "$p = Get-NetConnectionProfile | Where-Object { $_.IPv4Connectivity -eq 'Internet' -and $_.InterfaceAlias -notlike '*Loopback*' } | Select-Object -First 1; if ($p) { Set-NetConnectionProfile -InterfaceIndex $p.InterfaceIndex -NetworkCategory Private; Write-Host ('       OK: ' + $p.InterfaceAlias + ' ahora es Privada') } else { Write-Host '       AVISO: No se encontro Wi-Fi activa' }"

echo.
echo  [2/4] Firewall puerto 3000...
call "%~dp0PERMITIR-RED-FIREWALL.bat" silent

echo.
echo  [3/4] Probando servidor...
netstat -ano | findstr ":3000.*LISTENING" >nul
if errorlevel 1 (
    echo       NO hay servidor. Ejecute INICIAR-SERVIDOR.bat
) else (
    echo       Servidor activo en puerto 3000
)

powershell -NoProfile -Command "try { $r=Invoke-WebRequest 'http://192.168.1.37:3000/api/health' -UseBasicParsing -TimeoutSec 3; Write-Host '       Prueba LAN: OK' } catch { $ips=Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -like '192.168.*' }; foreach($i in $ips){ $u='http://'+$i.IPAddress+':3000/api/health'; try { Invoke-WebRequest $u -UseBasicParsing -TimeoutSec 2 | Out-Null; Write-Host ('       Prueba LAN OK: '+$i.IPAddress) } catch {} } }"

echo.
echo  [4/4] URL para el CELULAR (copie exactamente, con PUNTOS no comas):
powershell -NoProfile -Command "Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -like '192.168.*' } | ForEach-Object { Write-Host (''); Write-Host ('       http://' + $_.IPAddress + ':3000'); Write-Host ('') }"

echo.
echo  EN EL CELULAR revise:
echo    - Misma Wi-Fi que esta PC (no datos 4G)
echo    - Wi-Fi de INVITADOS no sirve en muchos routers
echo    - Escriba PUNTOS: 192.168.1.37  (NO use coma 192.168,1.37)
echo    - Pruebe primero: http://192.168.1.37:3000/api/health
echo.
echo  Si aun no abre: el router puede tener "aislamiento AP".
echo  Entre al router y desactive "AP Isolation" / "Aislamiento cliente".
echo.
pause

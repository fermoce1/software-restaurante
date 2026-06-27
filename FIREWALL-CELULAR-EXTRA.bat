@echo off
chcp 65001 >nul 2>&1
cd /d "%~dp0"

net session >nul 2>&1
if errorlevel 1 (
    powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
    exit /b 0
)

echo Agregando reglas extra para hotspot y red local...

netsh advfirewall firewall delete rule name="Sanmy TPV Hotspot entrada" >nul 2>&1
netsh advfirewall firewall add rule name="Sanmy TPV Hotspot entrada" dir=in action=allow protocol=TCP localport=3000 remoteip=192.168.137.0/24,192.168.43.0/24,192.168.173.0/24,192.168.1.0/24 profile=any

netsh advfirewall firewall delete rule name="Sanmy TPV Node.js" >nul 2>&1
if exist "C:\Program Files\nodejs\node.exe" (
    netsh advfirewall firewall add rule name="Sanmy TPV Node.js" dir=in action=allow program="C:\Program Files\nodejs\node.exe" enable=yes profile=any
)

powershell -NoProfile -Command "Set-NetFirewallRule -DisplayGroup 'Redes principales' -Enabled True -ErrorAction SilentlyContinue; Set-NetFirewallRule -DisplayGroup 'Network Discovery' -Enabled True -ErrorAction SilentlyContinue"

echo.
echo Listo. Reglas extra para celular/hotspot aplicadas.
echo Ahora ejecute CELULAR-NO-ABRE.bat
echo.
pause

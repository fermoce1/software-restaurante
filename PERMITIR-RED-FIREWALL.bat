@echo off
chcp 65001 >nul 2>&1
cd /d "%~dp0"

echo.
echo  SANMY TPV - Permitir conexiones en red (Firewall)
echo  ==================================================
echo.
echo  Este script debe ejecutarse en la PC SERVIDOR.
echo  Permite que otras PCs y celulares entren por el puerto 3000.
echo.

net session >nul 2>&1
if errorlevel 1 (
    echo  Se necesitan permisos de administrador.
    echo  Solicitando elevacion...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath '%~f0' -ArgumentList 'silent' -Verb RunAs"
    exit /b 0
)

set "RULE_IN=Sanmy TPV Servidor (TCP 3000 entrada)"
set "RULE_OUT=Sanmy TPV Servidor (TCP 3000 salida)"

echo  Agregando reglas de firewall...

netsh advfirewall firewall delete rule name="%RULE_IN%" >nul 2>&1
netsh advfirewall firewall delete rule name="%RULE_OUT%" >nul 2>&1

netsh advfirewall firewall add rule name="%RULE_IN%" dir=in action=allow protocol=TCP localport=3000 profile=any
if errorlevel 1 (
    echo  ERROR al crear regla de entrada.
    if /i not "%~1"=="silent" pause
    exit /b 1
)

netsh advfirewall firewall add rule name="%RULE_OUT%" dir=out action=allow protocol=TCP localport=3000 profile=any
if errorlevel 1 (
    echo  ERROR al crear regla de salida.
    if /i not "%~1"=="silent" pause
    exit /b 1
)

set "NODE_EXE="
if exist "%~dp0runtime\node\node.exe" set "NODE_EXE=%~dp0runtime\node\node.exe"
if not defined NODE_EXE if exist "C:\Program Files\nodejs\node.exe" set "NODE_EXE=C:\Program Files\nodejs\node.exe"

if defined NODE_EXE (
    netsh advfirewall firewall delete rule name="Sanmy TPV Node.js" >nul 2>&1
    netsh advfirewall firewall add rule name="Sanmy TPV Node.js" dir=in action=allow program="%NODE_EXE%" enable=yes profile=any
    echo  Regla para Node.js: %NODE_EXE%
)

echo.
echo  LISTO. Puerto 3000 permitido en el firewall.
echo.
echo  Siguiente paso:
echo    1. INICIAR-SERVIDOR.bat o ABRIR-SISTEMA.bat
echo    2. En el celular (misma Wi-Fi): http://192.168.1.37:3000
echo    3. O escanee el QR con MOSTRAR-QR-TERMINAL.bat
echo.
if /i not "%~1"=="silent" pause

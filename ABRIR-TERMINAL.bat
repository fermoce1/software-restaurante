@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  SANMY TPV — Terminal en red
echo  ===========================
echo.
echo  Conecta esta PC al TPV que corre en el servidor.
echo  No instala nada: solo abre el navegador.
echo.

set "CFG=%~dp0sanmy-terminal-ip.txt"
set "DEFAULT_IP="

if exist "%CFG%" (
    for /f "usebackq delims=" %%a in ("%CFG%") do (
        if not defined DEFAULT_IP set "DEFAULT_IP=%%a"
    )
)

if defined DEFAULT_IP (
    echo  Ultima IP del servidor: %DEFAULT_IP%
    echo.
)

set "SERVER_IP="
if defined DEFAULT_IP (
    set /p "SERVER_IP=IP del servidor [%DEFAULT_IP%]: "
    if not defined SERVER_IP set "SERVER_IP=%DEFAULT_IP%"
) else (
    set /p "SERVER_IP=IP del servidor (ej. 192.168.1.50): "
)

if not defined SERVER_IP (
    echo.
    echo  No ingreso una IP. Saliendo.
    pause
    exit /b 1
)

set "SERVER_IP=%SERVER_IP: =%"

echo %SERVER_IP%> "%CFG%"

set "URL=http://%SERVER_IP%:3000/"

echo.
echo  Verificando servidor en %URL% ...

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "try { $r = Invoke-WebRequest -Uri 'http://%SERVER_IP%:3000/api/health' -UseBasicParsing -TimeoutSec 6; if ($r.StatusCode -eq 200) { Write-Host '  OK: Servidor Sanmy detectado.'; exit 0 } exit 1 } catch { Write-Host '  AVISO: No se detecto el servidor en esa IP.'; Write-Host '  Revise: servidor encendido, misma red Wi-Fi/LAN, firewall (PERMITIR-RED-FIREWALL.bat).'; exit 1 }"

echo.
echo  Abriendo navegador...
echo.

set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"

set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"

if exist "%CHROME%" (
    start "" "%CHROME%" "%URL%"
) else if exist "%EDGE%" (
    start "" "%EDGE%" "%URL%"
) else (
    start "" "%URL%"
)

echo  Terminal lista. URL: %URL%
echo.
pause

@echo off
chcp 65001 >nul 2>&1
cd /d "%~dp0"

echo.
echo  SANMY - Conectar celular (FORMA MAS SENCILLA)
echo  =============================================
echo.

REM Servidor
netstat -ano | findstr ":3000.*LISTENING" >nul
if errorlevel 1 (
    echo  Iniciando servidor...
    echo  Iniciando servidor en segundo plano...
    powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\iniciar-servidor-oculto.ps1"
    powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\esperar-servidor.ps1" -Port 3000 -TimeoutSec 45
)

echo  Abriendo pantalla con QR grande...
echo.
echo  EN EL CELULAR:
echo    1. Misma Wi-Fi que esta PC + 4G apagado
echo    2. Chrome -^> escriba la URL grande que sale en pantalla
echo    3. Crear icono Sanmy en pantalla de inicio (paso 3 en pantalla)
echo    4. (Opcional) Escanear QR
echo.

set "URL=http://localhost:3000/conectar.html"

set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"

if exist "%CHROME%" (start "" "%CHROME%" "%URL%") else if exist "%EDGE%" (start "" "%EDGE%" "%URL%") else (start "" "%URL%")

echo  Deje esta ventana del QR visible para que escaneen.
echo.
pause

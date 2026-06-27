@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  SANMY TPV — Reparar y abrir
echo  ============================
echo.

set "NODE_EXE="
if exist "%~dp0runtime\node\node.exe" (
    set "NODE_EXE=%~dp0runtime\node\node.exe"
    set "PATH=%~dp0runtime\node;%PATH%"
) else if exist "C:\Program Files\nodejs\node.exe" (
    set "NODE_EXE=C:\Program Files\nodejs\node.exe"
    set "PATH=C:\Program Files\nodejs;%PATH%"
)

if not defined NODE_EXE (
    where node >nul 2>&1
    if not errorlevel 1 (
        for /f "delims=" %%i in ('where node 2^>nul') do (
            if not defined NODE_EXE set "NODE_EXE=%%i"
        )
    )
)

if not defined NODE_EXE (
    echo  ERROR: No se encontro Node.js.
    echo.
    echo  Solucion:
    echo    1. Instale Node.js LTS desde https://nodejs.org
    echo    2. O ejecute PREPARAR-OFFLINE.bat con internet
    echo.
    pause
    exit /b 1
)

echo  [OK] Node.js: %NODE_EXE%
"%NODE_EXE%" -v

if not exist "node_modules\express" (
    echo.
    echo  Instalando dependencias (primera vez)...
    call npm install --no-fund --no-audit
    if errorlevel 1 (
        echo  ERROR: npm install fallo. Revise su conexion a internet.
        pause
        exit /b 1
    )
)

echo  [OK] Dependencias listas

echo.
echo  Comprobando firewall (celular/tablet)...
netsh advfirewall firewall show rule name="Sanmy TPV Servidor (TCP 3000 entrada)" >nul 2>&1
if errorlevel 1 (
    echo.
    echo  *** IMPORTANTE PARA CELULAR ***
    echo  El firewall NO esta configurado. El QR no funcionara hasta hacer esto:
    echo  Clic DERECHO en PERMITIR-RED-FIREWALL.bat -^> Ejecutar como administrador
    echo.
    call "%~dp0PERMITIR-RED-FIREWALL.bat" silent
)

powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:3000/api/health' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } exit 1 } catch { exit 1 }"
if errorlevel 1 (
    echo.
    echo  Iniciando servidor en segundo plano...
    powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\iniciar-servidor-oculto.ps1"
    echo  Esperando respuesta (max 45 seg)...
    powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\esperar-servidor.ps1" -Port 3000 -TimeoutSec 45
    if errorlevel 1 (
        echo.
        echo  ERROR: El servidor no respondio.
        echo.
        echo  Revise logs\sanmy-servidor-error.log o ejecute INICIAR-SERVIDOR.bat
        echo  Pruebe: CERRAR-SERVIDOR.bat y vuelva a ejecutar este archivo.
        echo.
        pause
        exit /b 1
    )
) else (
    echo  [OK] Servidor ya activo en puerto 3000
)

set "URL=http://localhost:3000/"

set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"

echo.
echo  Abriendo navegador: %URL%
if exist "%CHROME%" (
    start "" "%CHROME%" "%URL%"
) else if exist "%EDGE%" (
    start "" "%EDGE%" "%URL%"
) else (
    start "" "%URL%"
)

echo.
echo  LISTO. Si la pagina no carga, copie en el navegador:
echo  %URL%
echo.
pause

@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  SANMY RESTAURANTES TPV
echo  ======================
echo.

set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"

set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"

set "NODE_EXE="
if exist "%~dp0runtime\node\node.exe" (
    set "NODE_EXE=%~dp0runtime\node\node.exe"
    set "PATH=%~dp0runtime\node;%PATH%"
) else if exist "C:\Program Files\nodejs\node.exe" (
    set "NODE_EXE=C:\Program Files\nodejs\node.exe"
    set "PATH=C:\Program Files\nodejs;%PATH%"
)

if not defined NODE_EXE (
    echo  Node.js no encontrado. Abriendo solo la interfaz...
    goto ABRIR_HTML
)

if not exist "node_modules\express" (
    echo  Instalando dependencias...
    call npm install --no-fund --no-audit
    if errorlevel 1 (
        echo  Error al instalar dependencias.
        goto ABRIR_HTML
    )
)

echo  Iniciando servidor...
start "Sanmy TPV Servidor" /MIN "%NODE_EXE%" server.js
timeout /t 3 /nobreak >nul

if exist "%CHROME%" (
    start "" "%CHROME%" "http://localhost:3000/"
) else if exist "%EDGE%" (
    start "" "%EDGE%" "http://localhost:3000/"
) else (
    start "" "http://localhost:3000/"
)

echo  Sistema abierto en http://localhost:3000
echo.
exit /b 0

:ABRIR_HTML
if exist "%CHROME%" (
    start "" "%CHROME%" "file:///%~dp0tpv-solvermedia.html"
) else if exist "%EDGE%" (
    start "" "%EDGE%" "file:///%~dp0tpv-solvermedia.html"
) else (
    start "" "%~dp0tpv-solvermedia.html"
)
echo  Interfaz abierta (sin servidor). Para BD completa instale Node.js.
pause

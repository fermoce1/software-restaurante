@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "SANMY_SILENT=0"
if /i "%~1"=="silent" set "SANMY_SILENT=1"

if "%SANMY_SILENT%"=="0" goto MODO_NORMAL
goto MODO_SILENTO

:MODO_NORMAL
echo.
echo  SANMY CONTA
echo  ===========
echo.

:MODO_SILENTO
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"

set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"

set "NODE_EXE="
if exist "%~dp0runtime\node\node.exe" (
    set "NODE_EXE=%~dp0runtime\node\node.exe"
    set "PATH=%~dp0runtime\node;%PATH%"
)
if not defined NODE_EXE if exist "C:\Program Files\nodejs\node.exe" (
    set "NODE_EXE=C:\Program Files\nodejs\node.exe"
    set "PATH=C:\Program Files\nodejs;%PATH%"
)
if not defined NODE_EXE (
    where node >nul 2>&1
    if not errorlevel 1 for /f "delims=" %%i in ('where node 2^>nul') do if not defined NODE_EXE set "NODE_EXE=%%i"
)

if not defined NODE_EXE goto SIN_NODE

if not exist "node_modules\express" (
    if "%SANMY_SILENT%"=="0" echo  Instalando dependencias...
    call npm install --no-fund --no-audit
    if errorlevel 1 goto ERROR_SERVIDOR
)

set "URL=http://localhost:3010/abrir.html"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\probar-servidor.ps1" -Port 3010 -TimeoutSec 2
if errorlevel 1 goto INICIAR_SERVIDOR

if "%SANMY_SILENT%"=="0" echo  Servidor activo
goto ABRIR_NAVEGADOR

:INICIAR_SERVIDOR
if "%SANMY_SILENT%"=="0" echo  Iniciando servidor...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\iniciar-servidor-conta-oculto.ps1"
if errorlevel 1 goto ERROR_SERVIDOR
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\esperar-servidor.ps1" -Port 3010 -TimeoutSec 45
if errorlevel 1 goto ERROR_SERVIDOR
goto ABRIR_NAVEGADOR

:ERROR_SERVIDOR
if "%SANMY_SILENT%"=="1" goto ALERTA_SERVIDOR
echo  ERROR: El servidor no arranco.
echo  Ejecute INICIAR-SERVIDOR-CONTA.bat para ver el detalle.
pause
exit /b 1

:ALERTA_SERVIDOR
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\alerta-conta.ps1" -Mensaje "El servidor no arranco. Ejecute INICIAR-SERVIDOR-CONTA.bat para ver el error, o revise logs\sanmy-conta-servidor-error.log"
exit /b 1

:ABRIR_NAVEGADOR
if "%SANMY_SILENT%"=="0" echo  Abriendo Sanmy Conta...
if exist "%CHROME%" start "" "%CHROME%" --app=%URL% & goto FIN_OK
if exist "%EDGE%" start "" "%EDGE%" --app=%URL% & goto FIN_OK
start "" "%URL%"

:FIN_OK
if "%SANMY_SILENT%"=="0" (
    echo.
    echo  Listo: %URL%
    echo  Servidor en segundo plano. Ver errores: INICIAR-SERVIDOR-CONTA.bat
    echo  Detener: CERRAR-CONTA.bat
    echo.
    pause
)
exit /b 0

:SIN_NODE
if "%SANMY_SILENT%"=="1" goto ALERTA_NODE
echo  Node.js no encontrado.
echo  Ejecute INSTALAR-SANMY-CONTA.bat o reinstale el paquete.
pause
exit /b 1

:ALERTA_NODE
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\alerta-conta.ps1" -Mensaje "Node.js no encontrado. Ejecute INSTALAR-SANMY-CONTA.bat para reinstalar Sanmy Conta."
exit /b 1

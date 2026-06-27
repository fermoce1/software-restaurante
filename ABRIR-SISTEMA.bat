@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "SANMY_SILENT=0"
if /i "%~1"=="silent" set "SANMY_SILENT=1"

if "%SANMY_SILENT%"=="0" goto MODO_NORMAL
goto MODO_SILENTO

:MODO_NORMAL
echo.
echo  SANMY RESTAURANTES TPV
echo  ======================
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
    if "%SANMY_SILENT%"=="0" echo  Instalando dependencias, espere un momento
    call npm install --no-fund --no-audit
    if errorlevel 1 goto ABRIR_HTML
)

set "URL=http://localhost:3000/abrir.html"

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\probar-servidor.ps1" -Port 3000 -TimeoutSec 2
if errorlevel 1 goto INICIAR_SERVIDOR

if "%SANMY_SILENT%"=="0" echo  Servidor activo en puerto 3000
goto ABRIR_NAVEGADOR

:INICIAR_SERVIDOR
if "%SANMY_SILENT%"=="0" echo  Iniciando servidor Sanmy en segundo plano
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\iniciar-servidor-oculto.ps1"
if errorlevel 1 goto ERROR_SERVIDOR
if "%SANMY_SILENT%"=="0" echo  Esperando servidor
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\esperar-servidor.ps1" -Port 3000 -TimeoutSec 45
if errorlevel 1 goto ERROR_SERVIDOR
goto ABRIR_NAVEGADOR

:ERROR_SERVIDOR
if "%SANMY_SILENT%"=="1" goto ALERTA_SERVIDOR
echo.
echo  ERROR: El servidor no arranco.
echo  Ejecute INICIAR-SERVIDOR.bat para ver el detalle.
echo.
pause
exit /b 1

:ALERTA_SERVIDOR
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\alerta-sanmy.ps1" -Mensaje "El servidor no arranco. Ejecute INICIAR-SERVIDOR.bat para ver el error."
exit /b 1

:ABRIR_NAVEGADOR
if "%SANMY_SILENT%"=="0" echo  Abriendo Sanmy en el navegador
if exist "%CHROME%" start "" "%CHROME%" --app=%URL% & goto FIN_OK
if exist "%EDGE%" start "" "%EDGE%" --app=%URL% & goto FIN_OK
start "" "%URL%"
goto FIN_OK

:FIN_OK
if "%SANMY_SILENT%"=="0" (
    echo.
    echo  Listo: %URL%
    echo  El servidor corre en segundo plano (sin ventana verde).
    echo  Para ver errores: INICIAR-SERVIDOR.bat
    echo  Para detenerlo: CERRAR-SERVIDOR.bat
    echo.
    pause
)
exit /b 0

:SIN_NODE
if "%SANMY_SILENT%"=="1" goto ALERTA_NODE
echo  Node.js no encontrado
goto ABRIR_HTML

:ALERTA_NODE
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\alerta-sanmy.ps1" -Mensaje "Node.js no encontrado. Instale Node.js o ejecute INSTALAR-SANMY.bat"
goto ABRIR_HTML

:ABRIR_HTML
if "%SANMY_SILENT%"=="1" goto FIN_SILENTO
echo.
echo  Sin servidor la base de datos NO funciona.
echo  Instale Node.js desde https://nodejs.org
echo.
if exist "%CHROME%" start "" "%CHROME%" "file:///%~dp0tpv-solvermedia.html" & goto FIN_HTML
if exist "%EDGE%" start "" "%EDGE%" "file:///%~dp0tpv-solvermedia.html" & goto FIN_HTML
start "" "%~dp0tpv-solvermedia.html"
:FIN_HTML
if "%SANMY_SILENT%"=="0" pause
exit /b 0

:FIN_SILENTO
if exist "%CHROME%" start "" "%CHROME%" "file:///%~dp0tpv-solvermedia.html" & exit /b 0
if exist "%EDGE%" start "" "%EDGE%" "file:///%~dp0tpv-solvermedia.html" & exit /b 0
start "" "%~dp0tpv-solvermedia.html"
exit /b 0

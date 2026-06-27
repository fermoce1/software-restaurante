@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  SANMY RESTAURANTES TPV
echo  ======================
echo.

set "NODE_EXE="
set "NPM_CMD="

if exist "%~dp0runtime\node\node.exe" (
    set "NODE_EXE=%~dp0runtime\node\node.exe"
    set "NPM_CMD=%~dp0runtime\node\npm.cmd"
    set "PATH=%~dp0runtime\node;%PATH%"
) else if exist "C:\Program Files\nodejs\node.exe" (
    set "NODE_EXE=C:\Program Files\nodejs\node.exe"
    set "NPM_CMD=C:\Program Files\nodejs\npm.cmd"
    set "PATH=C:\Program Files\nodejs;%PATH%"
)

if not defined NODE_EXE (
    where node >nul 2>&1
    if not errorlevel 1 (
        set "NODE_EXE=node"
        set "NPM_CMD=npm"
    )
)

if not defined NODE_EXE (
    echo  ERROR: Node.js no esta instalado.
    echo  Ejecute INSTALAR-SANMY.bat o reinstale el programa.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo  Instalando dependencias...
    call "%NPM_CMD%" install
    if errorlevel 1 (
        echo  ERROR al instalar dependencias.
        pause
        exit /b 1
    )
)

call "%~dp0OBTENER-ID-EQUIPO.bat" silent

set "EQUIPO="
if exist "id_equipo.txt" (
    for /f "usebackq delims=" %%a in ("id_equipo.txt") do (
        if not defined EQUIPO set "EQUIPO=%%a"
    )
)

echo  Iniciando servidor en http://localhost:3000
echo  Para tablets en la red use la IP que muestra el servidor.
echo.

if defined EQUIPO (
    start "" "http://localhost:3000/?equipo=%EQUIPO%"
) else (
    start "" "http://localhost:3000/"
)

"%NODE_EXE%" server.js

@echo off
chcp 65001 >nul
cd /d "%~dp0"

:menu
cls
echo ==========================================
echo   SANMY TPV - Menu de pruebas
echo ==========================================
echo.
echo   1. Iniciar TPV (tpv-solvermedia.html)
echo   2. Generador de licencias (solo admin)
echo   3. Abrir PCID.exe
echo   4. Obtener CODE del equipo (PCID)
echo   5. Abrir carpeta del proyecto
echo   6. Activar licencia (pantalla directa)
echo   0. Salir
echo.
set /p OPCION="Elija una opcion: "

if "%OPCION%"=="1" goto tpv
if "%OPCION%"=="2" goto generador
if "%OPCION%"=="3" goto pcid
if "%OPCION%"=="4" goto id
if "%OPCION%"=="5" goto carpeta
if "%OPCION%"=="6" goto licencia
if "%OPCION%"=="0" exit /b 0
goto menu

:tpv
call "%~dp0INICIAR-SANMY.bat"
goto menu

:generador
start "" "%~dp0generador-licencias.html"
goto menu

:pcid
if exist "%~dp0PCID.exe" (
    start "" "%~dp0PCID.exe"
) else (
    echo.
    echo [AVISO] No se encontro PCID.exe en esta carpeta.
    echo Copie PCID.exe a: %~dp0
    pause
)
goto menu

:id
call "%~dp0OBTENER-ID-EQUIPO.bat"
goto menu

:carpeta
explorer "%~dp0"
goto menu

:licencia
call "%~dp0ACTIVAR-LICENCIA.bat"
goto menu

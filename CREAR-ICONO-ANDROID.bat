@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo  SANMY — Icono en Android (un toque para abrir)
echo  ===============================================
echo.
echo  Paso 1: Generando iconos de la aplicacion...
node instalador\generar-iconos-pwa.js
if errorlevel 1 (
    echo  Error al generar iconos. Verifique que Node.js este instalado.
    pause
    exit /b 1
)

echo.
echo  Paso 2: Asegurese de que el servidor este activo (ABRIR-SISTEMA.bat).
echo.
echo  Paso 3: En el CELULAR (misma WiFi que la PC):
echo    - Escanee el QR con Chrome o abra la URL en Chrome
echo    - Si el boton no instala: menu ⋮ → Instalar aplicacion
echo      o Anadir a pantalla de inicio → Instalar / Anadir
echo.
echo  IMPORTANTE: Use Chrome en el celular, no solo la camara.
echo  En WiFi local el menu ⋮ es el metodo que siempre funciona.
echo.
echo  Después: un toque en el icono Sanmy abre el TPV directo.
echo.

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador\mostrar-qr-android.ps1"

echo.
pause

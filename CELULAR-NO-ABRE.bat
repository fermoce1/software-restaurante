@echo off
chcp 65001 >nul 2>&1
cd /d "%~dp0"
title Sanmy - Guia celular paso a paso
color 0B
cls

echo.
echo  ============================================================
echo    SANMY TPV - EL CELULAR NO ABRE (pero la PC si)
echo  ============================================================
echo.
echo  En la PC funciona = Sanmy esta BIEN.
echo  El celular no entra = problema de RED, no del programa.
echo.
echo  ============================================================
echo   METODO 1 - HOTSPOT DEL CELULAR (pruebe este primero)
echo  ============================================================
echo.
echo  1. En el CELULAR:
echo     Ajustes -^> Conexion / Hotspot -^> Zona Wi-Fi portatil ON
echo     Anote la clave Wi-Fi
echo.
echo  2. En la PC (esta computadora):
echo     Conectese al Wi-Fi del CELULAR (no al del router)
echo.
echo  3. Ejecute: MOSTRAR-IP-SERVIDOR.bat
echo     Aparecera una IP tipo 192.168.43.x o 192.168.137.x
echo.
echo  4. En el CELULAR (Chrome), use ESA IP:
echo     http://LA-IP-QUE-SALIO:3000
echo.
echo  ============================================================
echo   METODO 2 - HOTSPOT DE LA PC
echo  ============================================================
echo.
echo  1. Windows + I -^> Red -^> Zona con cobertura -^> ON
echo  2. Celular conectado al Wi-Fi de ESTA PC
echo  3. Chrome en celular: http://192.168.137.1:3000
echo.
echo  ============================================================
echo   METODO 3 - MISMO ROUTER (si tiene acceso)
echo  ============================================================
echo.
echo  Router 192.168.1.1 -^> desactivar "Aislamiento AP"
echo  Celular misma Wi-Fi, datos OFF
echo  http://192.168.1.37:3000
echo.
echo  ============================================================
echo.

netstat -ano | findstr ":3000.*LISTENING" >nul
if errorlevel 1 (
    color 0C
    echo  AVISO: Servidor APAGADO. Ejecute INICIAR-SERVIDOR.bat ahora.
    echo.
) else (
    echo  [OK] Servidor activo en puerto 3000
    echo.
)

echo  Abriendo configuracion de hotspot de Windows...
start ms-settings:network-mobilehotspot

echo.
echo  Despues de conectar el celular, pulse una tecla para
echo  mostrar las IPs que debe usar...
pause >nul

call "%~dp0MOSTRAR-IP-SERVIDOR.bat"

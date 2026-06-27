@echo off
chcp 65001 >nul 2>&1
cd /d "%~dp0"
title Sanmy - Pagina de prueba celular

echo Abriendo pagina simple de prueba para celular...
echo Si esta pagina carga en el celular, Sanmy tambien funcionara.

set "URL=http://localhost:3000/test-celular.html"
start "" "%URL%"
echo.
echo En el celular abra la misma ruta cambiando localhost por la IP:
echo http://192.168.1.37:3000/test-celular.html
pause

@echo off

chcp 65001 >nul

cd /d "%~dp0"



echo.

echo  SANMY TPV — Estado del servidor

echo  ===============================

echo.



powershell -NoProfile -ExecutionPolicy Bypass -Command ^

  "try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:3000/api/health' -UseBasicParsing -TimeoutSec 3; if ($r.StatusCode -eq 200) { Write-Host '  Estado: ACTIVO (responde OK)'; Write-Host '  URL:    http://localhost:3000'; Write-Host '  Modo:   segundo plano (sin ventana)'; exit 0 } Write-Host '  Estado: NO RESPONDE'; exit 1 } catch { Write-Host '  Estado: APAGADO o no accesible'; exit 1 }"



if errorlevel 1 (

    echo.

    echo  Para iniciar: icono Sanmy TPV o ABRIR-SISTEMA.bat

) else (

    echo.

    netstat -ano | findstr ":3000" | findstr "LISTENING"

    echo.

    echo  Logs: logs\sanmy-servidor.log

    echo  Ver ventana del servidor: INICIAR-SERVIDOR.bat

    echo  Detener: CERRAR-SERVIDOR.bat

)



echo.

pause


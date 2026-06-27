@echo off
cd /d "%~dp0"
call "%~dp0ABRIR-SISTEMA.bat" silent
exit /b %ERRORLEVEL%

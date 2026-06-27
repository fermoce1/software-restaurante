@echo off
cd /d "%~dp0"
call "%~dp0ABRIR-CONTA.bat" silent
exit /b %ERRORLEVEL%

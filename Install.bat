@echo off
setlocal
title Antigravity Localization - Install

set "SETUP_SCRIPT=%~dp0portable\setup.ps1"
if not exist "%SETUP_SCRIPT%" (
    echo.
    echo   Setup files are missing. Extract the complete ZIP first.
    echo.
    echo   Press any key to close this window.
    pause >nul
    exit /b 1
)

"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%SETUP_SCRIPT%" -Action Install %*
set "SETUP_RESULT=%ERRORLEVEL%"

echo.
echo   Press any key to close this window.
pause >nul
exit /b %SETUP_RESULT%

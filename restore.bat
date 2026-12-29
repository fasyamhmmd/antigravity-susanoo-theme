@echo off
setlocal
title Antigravity Susanoo Theme - Restore ke Asli

echo ========================================================
echo   ANTIGRAVITY SUSANOO COSMIC VIOLET - RESTORE KE ASLI
echo   Mengembalikan app.asar dari Backup Terverifikasi SHA-256
echo ========================================================
echo.

set "RUNTIME_EXE="
set "ELECTRON_RUN_AS_NODE="

for %%I in (node.exe) do if not "%%~$PATH:I"=="" set "RUNTIME_EXE=%%~$PATH:I"
if not defined RUNTIME_EXE if exist "%ProgramFiles%\nodejs\node.exe" set "RUNTIME_EXE=%ProgramFiles%\nodejs\node.exe"
if not defined RUNTIME_EXE if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "RUNTIME_EXE=%ProgramFiles(x86)%\nodejs\node.exe"
if not defined RUNTIME_EXE if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "RUNTIME_EXE=%LOCALAPPDATA%\Programs\nodejs\node.exe"
if not defined RUNTIME_EXE if exist "%USERPROFILE%\scoop\shims\node.exe" set "RUNTIME_EXE=%USERPROFILE%\scoop\shims\node.exe"

if not defined RUNTIME_EXE if exist "%LOCALAPPDATA%\Programs\Antigravity\Antigravity.exe" (
  set "RUNTIME_EXE=%LOCALAPPDATA%\Programs\Antigravity\Antigravity.exe"
  set "ELECTRON_RUN_AS_NODE=1"
)
if not defined RUNTIME_EXE if exist "%LOCALAPPDATA%\Programs\antigravity\Antigravity.exe" (
  set "RUNTIME_EXE=%LOCALAPPDATA%\Programs\antigravity\Antigravity.exe"
  set "ELECTRON_RUN_AS_NODE=1"
)
if not defined RUNTIME_EXE if exist "%ProgramFiles%\Antigravity\Antigravity.exe" (
  set "RUNTIME_EXE=%ProgramFiles%\Antigravity\Antigravity.exe"
  set "ELECTRON_RUN_AS_NODE=1"
)

if not defined RUNTIME_EXE (
  echo [ERROR] Node.js maupun Antigravity.exe tidak ditemukan.
  echo.
  if not defined NO_PAUSE pause
  exit /b 1
)

if defined ELECTRON_RUN_AS_NODE goto :RunElectron
"%RUNTIME_EXE%" "%~dp0patcher.cjs" restore %*
set "ERR=%ERRORLEVEL%"
goto :AfterRun

:RunElectron
set "LOG_OUT=%TEMP%\agy-susanoo-restore-%RANDOM%%RANDOM%.log"
start "" /wait /b "%RUNTIME_EXE%" "%~dp0patcher.cjs" restore %* > "%LOG_OUT%" 2>&1
set "ERR=%ERRORLEVEL%"
if exist "%LOG_OUT%" type "%LOG_OUT%"
if exist "%LOG_OUT%" del /f /q "%LOG_OUT%" >nul 2>&1

:AfterRun
echo.
if "%ERR%"=="0" (
  echo Antigravity sudah kembali 100%% bersih seperti semula.
) else (
  echo Restore gagal atau backup tidak ditemukan.
)
echo.
if not defined NO_PAUSE pause
exit /b %ERR%

@echo off
setlocal
title Antigravity Susanoo Theme - Install

echo ========================================================
echo   ANTIGRAVITY SUSANOO COSMIC VIOLET - INSTALLER
echo   100%% Offline ^| Preload-Only ^| Auto Backup SHA-256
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
  echo [ERROR] Node.js maupun Antigravity.exe tidak ditemukan di sistem ini.
  echo Silakan install Node.js 18+ dari https://nodejs.org lalu coba lagi.
  echo.
  if not defined NO_PAUSE pause
  exit /b 1
)

echo Menggunakan runtime: %RUNTIME_EXE%
echo.

if defined ELECTRON_RUN_AS_NODE goto :RunElectron
"%RUNTIME_EXE%" "%~dp0patcher.cjs" install %*
set "ERR=%ERRORLEVEL%"
goto :AfterRun

:RunElectron
set "LOG_OUT=%TEMP%\agy-susanoo-install-%RANDOM%%RANDOM%.log"
start "" /wait /b "%RUNTIME_EXE%" "%~dp0patcher.cjs" install %* > "%LOG_OUT%" 2>&1
set "ERR=%ERRORLEVEL%"
if exist "%LOG_OUT%" type "%LOG_OUT%"
if exist "%LOG_OUT%" del /f /q "%LOG_OUT%" >nul 2>&1

:AfterRun
echo.
if "%ERR%"=="0" (
  echo Selesai! Silakan buka kembali aplikasi Antigravity.
  echo Tips: Tekan Alt+Shift+T untuk ON/OFF tema, Alt+Shift+P untuk ganti preset.
) else (
  echo Pemasangan dibatalkan atau gagal. Tidak ada file sistem yang rusak.
)
echo.
if not defined NO_PAUSE pause
exit /b %ERR%

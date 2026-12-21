@echo off
setlocal
title Chromaburn - Start and Play
cd /d "%~dp0"
py -3 -c "import sys;sys.exit(sys.version_info < (3,8))" >nul 2>&1
if not errorlevel 1 goto use_py
python -c "import sys;sys.exit(sys.version_info < (3,8))" >nul 2>&1
if not errorlevel 1 goto use_python
python3 -c "import sys;sys.exit(sys.version_info < (3,8))" >nul 2>&1
if not errorlevel 1 goto use_python3
echo Python 3.8 or newer was not found.
echo Install Python 3 from https://www.python.org/downloads/
echo Enable Add Python to PATH during installation, then run this again.
echo.
echo Or open CHROMABURN.html directly to play without a server or Python.
pause
exit /b 1
:use_py
py -3 "%~dp0start_play.py"
goto finished
:use_python
python "%~dp0start_play.py"
goto finished
:use_python3
python3 "%~dp0start_play.py"
:finished
if errorlevel 1 pause
endlocal

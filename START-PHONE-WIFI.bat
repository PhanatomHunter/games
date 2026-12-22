@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 start_play.py --lan --no-browser
  goto done
)
where python >nul 2>nul
if %errorlevel%==0 (
  python start_play.py --lan --no-browser
  goto done
)
where python3 >nul 2>nul
if %errorlevel%==0 (
  python3 start_play.py --lan --no-browser
  goto done
)
echo Python 3.8+ is required for this launcher.
echo Install Python from python.org and enable Add Python to PATH.
echo Or open MetalSug4D.html directly in Chrome or Edge.
:done
pause

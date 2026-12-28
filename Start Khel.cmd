@echo off
setlocal
pushd "%~dp0website" || exit /b 1
echo Starting Khel. Open http://127.0.0.1:5174/ when ready.
call npm.cmd start
if errorlevel 1 pause
popd
endlocal

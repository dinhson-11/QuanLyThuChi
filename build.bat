@echo off
rem Build frontend vao backend\src\main\resources\static, sau do dong goi backend\target\thuchi.jar

echo [1/2] Build frontend...
cd /d "%~dp0frontend"
if errorlevel 1 goto fail
call npm ci
if errorlevel 1 goto fail
call npm run build
if errorlevel 1 goto fail

echo [2/2] Build backend (chay test va dong goi jar)...
cd /d "%~dp0backend"
if errorlevel 1 goto fail
call .\mvnw.cmd package
if errorlevel 1 goto fail

echo.
echo Xong. File chay: backend\target\thuchi.jar
echo Chay hang ngay bang start.bat
exit /b 0

:fail
echo.
echo BUILD LOI. Xem thong bao o tren.
exit /b 1

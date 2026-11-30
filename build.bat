@echo off
setlocal
rem Build frontend vao backend\src\main\resources\static, sau do dong goi backend\target\thuchi.jar

rem Bam double-click thi Explorer chay cmd /c voi hai dau nhay kep dau dong lenh, va cua so dong ngay khi xong.
rem Khi do phai pause de doc duoc Xong hoac BUILD LOI. Chay tu cmd hoac tu script thi khong pause.
set "PAUSE_AT_END="
echo %cmdcmdline%| findstr /L /C:"/c \"\"" >nul
if not errorlevel 1 set "PAUSE_AT_END=1"

echo Luu y: neu ung dung dang chay thi dong cua so "ThuChi" truoc khi build, vi jar dang bi giu mo.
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
if defined PAUSE_AT_END pause
exit /b 0

:fail
echo.
echo BUILD LOI. Xem thong bao o tren. Chua dung duoc ban moi (jar cu, neu co, van la ban cu).
if defined PAUSE_AT_END pause
exit /b 1

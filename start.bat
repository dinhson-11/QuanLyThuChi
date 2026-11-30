@echo off
rem Chay Thu Chi hang ngay: bat ung dung (neu chua chay) roi mo trinh duyet.
cd /d "%~dp0"

if exist "backend\target\thuchi.jar" goto check_running
echo Chua co backend\target\thuchi.jar. Hay chay build.bat truoc.
pause
exit /b 1

:check_running
netstat -ano | findstr /R /C:":8080 .*LISTENING" >nul
if not errorlevel 1 goto open_browser

echo Dang khoi dong Thu Chi...
start "ThuChi - dong cua so nay de tat ung dung" java -jar backend\target\thuchi.jar
set /a tries=0

:wait_loop
curl -s -o nul http://localhost:8080/api/v1/budget
if not errorlevel 1 goto open_browser
set /a tries+=1
if %tries% geq 60 goto fail_timeout
rem cho khoang 1 giay (ping chay duoc ca khi khong co ban phim, khac voi lenh timeout)
ping -n 2 127.0.0.1 >nul
goto wait_loop

:fail_timeout
echo Ung dung khong khoi dong duoc sau 60 giay. Xem cua so "ThuChi" de biet loi.
pause
exit /b 1

:open_browser
start "" http://localhost:8080
exit /b 0

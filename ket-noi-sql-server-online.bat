@echo off
setlocal enabledelayedexpansion
title Ket Noi SQL Server voi Vercel (bore.pub) - Tu Dong Phuc Hoi Thong Minh
color 0A

set BORE_PATH=%~dp0bore.exe
if not exist "%BORE_PATH%" (
    set BORE_PATH=C:\Users\Admin\Desktop\viettaxhelper.website\bore.exe
)

set LOCAL_PORT=1433
set REMOTE_SERVER=bore.pub
set REMOTE_PORT=54729
set COOLDOWN=15

echo ===================================================================
echo     KET NOI DUONG HAM SQL SERVER LOCAL CHO VERCEL (TU DONG HOAN TOAN)
echo ===================================================================
echo   - May chu duong ham : %REMOTE_SERVER%
echo   - Cong Vercel ket noi: %REMOTE_PORT%
echo   - Cong SQL Server    : %LOCAL_PORT%
echo ===================================================================
echo.
echo [Thong tin] Duong ham tu dong giam sat va duy tri ket noi 24/7.
echo [Co che thong minh] Khi bi rot mang hoac ngat ket noi, script se:
echo   1. Kiem tra va cho co Internet tro lai (khong spam loi).
echo   2. Tu dong cho may chu %REMOTE_SERVER% giai phong cong cu (15 giay).
echo   3. Ket noi lai hoan toan tu dong, triet tieu loi "port already in use".
echo.

:main_loop
:: 1. Kiem tra ket noi Internet toi thieu
ping -n 1 8.8.8.8 >nul 2>&1
if errorlevel 1 (
    echo [%time%] [CANH BAO] Khong co ket noi Internet! Dang tam dung cho mang...
    :wait_internet
    timeout /t 5 >nul
    ping -n 1 8.8.8.8 >nul 2>&1
    if errorlevel 1 goto wait_internet
    echo [%time%] [DA CO MANG] Internet da ket noi tro lai! Cho 5 giay on dinh...
    timeout /t 5 >nul
)

:: 2. Don dep tien trinh bore cu (tranh bi chiem socket tai local)
taskkill /F /IM bore.exe >nul 2>&1

:: 3. Khoi dong bore tunnel
echo [%date% %time%] Dang mo duong ham %REMOTE_SERVER% cong %REMOTE_PORT%...
"%BORE_PATH%" local %LOCAL_PORT% --to %REMOTE_SERVER% --port %REMOTE_PORT%

:: 4. Khi bore bi ngat ket noi hoac thoat ra
echo.
echo [%date% %time%] [CANH BAO] Duong ham vua bi ngat ket noi!
taskkill /F /IM bore.exe >nul 2>&1

:: 5. Kiem tra ngay xem co phai do rot mang Internet khong
ping -n 1 8.8.8.8 >nul 2>&1
if errorlevel 1 (
    echo [%time%] [ROT MANG] Phat hien mat Internet. Se tu dong ket noi lai ngay khi co mang.
    goto main_loop
)

:: 6. Neu van co mang ma bi thoat (do server bore.pub chua kip giai phong session cu)
echo [%time%] Dang cho %COOLDOWN% giay de may chu %REMOTE_SERVER% giai phong hoan toan cong %REMOTE_PORT%...
echo (Khoang cho nay giup triet tieu 100%% loi "server error: port already in use")
timeout /t %COOLDOWN% >nul

goto main_loop

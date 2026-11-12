@echo off
title Ket Noi SQL Server voi Vercel (bore.pub) - Tu Dong Ket Noi Lai
echo ========================================================
echo   DANG MO DUONG HAM KET NOI SQL SERVER LOCAL CHO VERCEL
echo ========================================================
echo.
echo Luu y: Luon giu cua so nay mo trong luc Vercel truy cap database!
echo Tu dong ket noi lai neu bi ngat ket noi.
echo.

:loop
echo [%date% %time%] Dang mo duong ham bore.pub cong 54729...
"C:\Users\Admin\Desktop\viettaxhelper.website\bore.exe" local 1433 --to bore.pub --port 54729
echo.
echo [%date% %time%] [CANH BAO] Ket noi bi gian doan hoac may chu tu choi.
echo Dang tu dong ket noi lai sau 3 giay...
timeout /t 3 >nul
goto loop

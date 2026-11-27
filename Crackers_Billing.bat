@echo off
title Selvi Crackers Bazzar - Billing System
echo ======================================================
echo    SELVI CRACKERS BAZZAR - OFFLINE BILLING SYSTEM
echo ======================================================
echo.
echo Starting local offline billing server...
echo.

cd /d "C:\Users\ELCOT\Desktop\EBill"

REM Open the billing screen directly in your browser
start "" http://localhost:5173/

REM Start the local billing application
call npm run dev -- --host

pause

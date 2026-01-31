@echo off
echo ================================================
echo  Medical Clinic Booking System - Setup Script
echo ================================================
echo.

echo Step 1: Installing backend dependencies...
cd /d d:\DevDolphins\clinic-booking-system
call npm install

if %ERRORLEVEL% neq 0 (
    echo ERROR: Failed to install backend dependencies
    pause
    exit /b 1
)

echo.
echo Step 2: Installing CLI dependencies...
cd cli
call npm install

if %ERRORLEVEL% neq 0 (
    echo ERROR: Failed to install CLI dependencies
    pause
    exit /b 1
)

cd ..

echo.
echo ================================================
echo  Setup Complete!
echo ================================================
echo.
echo To start the server, run:
echo   npm start
echo.
echo To run the CLI (in a separate terminal), run:
echo   cd cli
echo   npm start
echo.
pause

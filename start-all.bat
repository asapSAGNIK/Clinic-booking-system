@echo off
echo.
echo ===============================================================
echo   Medical Clinic Booking System - Starting All Services
echo ===============================================================
echo.

:: Create data directory if not exists
if not exist "data" mkdir data

:: Start each service in its own window
echo Starting API Gateway (port 3000)...
start "API Gateway" cmd /k "cd services\api-gateway && npm start"

timeout /t 2 /nobreak >nul

echo Starting Quota Service (port 3001)...
start "Quota Service" cmd /k "cd services\quota-service && npm start"

timeout /t 1 /nobreak >nul

echo Starting Holiday Service (port 3002)...
start "Holiday Service" cmd /k "cd services\holiday-service && npm start"

timeout /t 1 /nobreak >nul

echo Starting Pricing Service (port 3003)...
start "Pricing Service" cmd /k "cd services\pricing-service && npm start"

timeout /t 1 /nobreak >nul

echo Starting Booking Service (port 3004)...
start "Booking Service" cmd /k "cd services\booking-service && npm start"

echo.
echo ===============================================================
echo   All services started!
echo.
echo   API Gateway:     http://localhost:3000
echo   Quota Service:   http://localhost:3001
echo   Holiday Service: http://localhost:3002
echo   Pricing Service: http://localhost:3003
echo   Booking Service: http://localhost:3004
echo.
echo   Run the CLI in a new terminal:
echo     cd cli
echo     npm start
echo ===============================================================
echo.
pause

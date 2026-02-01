@echo off
echo.
echo ===============================================================
echo   Installing dependencies for all services...
echo ===============================================================
echo.

echo Installing API Gateway dependencies...
cd services\api-gateway
call npm install
cd ..\..

echo Installing Quota Service dependencies...
cd services\quota-service
call npm install
cd ..\..

echo Installing Holiday Service dependencies...
cd services\holiday-service
call npm install
cd ..\..

echo Installing Pricing Service dependencies...
cd services\pricing-service
call npm install
cd ..\..

echo Installing Booking Service dependencies...
cd services\booking-service
call npm install
cd ..\..

echo Installing CLI dependencies...
cd cli
call npm install
cd ..

echo.
echo ===============================================================
echo   All dependencies installed!
echo.
echo   Next steps:
echo     1. Run: start-all.bat
echo     2. In a new terminal: cd cli && npm start
echo ===============================================================
echo.
pause

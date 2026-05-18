@echo off
chcp 65001
setlocal enabledelayedexpansion

set ROOT=%~dp0
if "%ROOT:~-1%"=="\" set ROOT=%ROOT:~0,-1%

echo ============================================
echo   YingHuaiZhaoXi - Class AI Assistant
echo   Starting...
echo ============================================
echo.

python --version
if errorlevel 1 (
    echo [ERROR] Python not found
    pause
    exit /b 1
)

node --version
if errorlevel 1 (
    echo [ERROR] Node.js not found
    pause
    exit /b 1
)

if not exist "%ROOT%/backend/main.py" (
    echo [ERROR] backend/main.py not found at %ROOT%
    pause
    exit /b 1
)

if not exist "%ROOT%/frontend/package.json" (
    echo [ERROR] frontend/package.json not found at %ROOT%
    pause
    exit /b 1
)

if not exist "%ROOT%/frontend/node_modules" (
    echo [INFO] Installing frontend dependencies...
    cd /d "%ROOT%/frontend"
    call npm install
)

cd /d "%ROOT%/backend"
echo [INFO] Running database migration...
call alembic upgrade head

echo [1/2] Starting backend on port 8000...
start "Backend" cmd /k "cd /d %ROOT%/backend && python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload"

echo [2/2] Starting frontend on port 5173...
start "Frontend" cmd /k "cd /d %ROOT%/frontend && npm run dev"

echo.
echo ============================================
echo   Backend:  http://localhost:8000
echo   Frontend: http://localhost:5173
echo   API Docs: http://localhost:8000/docs
echo   Login:    http://localhost:5173/login
echo ============================================
echo.
echo   SMS Codes: backend\sms_codes.log
echo.
echo Services started. Close CMD windows to stop.
pause

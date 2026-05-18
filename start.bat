@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

set "ROOT=%~dp0"
set "ROOT=%ROOT:~0,-1%"

echo ============================================
echo   瀛怀朝夕 - 班主任AI助手
echo   启动中...
echo ============================================
echo.

:: Check Python
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 未找到 Python，请确保已安装并添加到 PATH
    pause
    exit /b 1
)

:: Check Node
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 未找到 Node.js，请确保已安装并添加到 PATH
    pause
    exit /b 1
)

:: Activate venv if exists
if exist "%ROOT%\backend\venv\Scripts\activate.bat" (
    echo [信息] 检测到 Python 虚拟环境，正在激活...
    call "%ROOT%\backend\venv\Scripts\activate.bat"
)

:: Install backend deps if needed
if not exist "%ROOT%\backend\venv\Lib\site-packages\fastapi" (
    if not exist "%ROOT%\backend\venv\Lib\site-packages\fastapi" (
        echo [信息] 正在安装后端依赖...
        pip install -r "%ROOT%\backend\requirements.txt" -q
    )
)

:: Install frontend deps if needed
if not exist "%ROOT%\frontend\node_modules" (
    echo [信息] 正在安装前端依赖...
    cd /d "%ROOT%\frontend" && npm install
)

:: Run Alembic migration if needed
cd /d "%ROOT%\backend"
echo [信息] 检查数据库迁移...
alembic upgrade head 2>nul

:: Start Backend
echo [1/2] 启动后端 (FastAPI :8000)...
start "Backend" cmd /k "cd /d "%ROOT%\backend" && python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload"

:: Start Frontend
echo [2/2] 启动前端 (Vite :5173)...
start "Frontend" cmd /k "cd /d "%ROOT%\frontend" && npm run dev"

echo.
echo ============================================
echo   后端:     http://localhost:8000
echo   前端:     http://localhost:5173
echo   API文档:  http://localhost:8000/docs
echo   登录页:   http://localhost:5173/login
echo ============================================
echo.
echo 两个服务窗口已打开，关闭它们可停止服务。
echo 按任意键关闭本窗口...
pause >nul

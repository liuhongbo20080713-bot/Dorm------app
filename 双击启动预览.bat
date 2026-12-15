@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ==========================================
echo   正在启动「宿光 · 宿舍小窝」预览服务...
echo   电脑浏览器打开: http://localhost:5173
echo   同 Wi-Fi 手机打开下方显示的 Network 网址
echo ==========================================
start "" http://localhost:5173
npm run dev
pause

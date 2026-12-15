@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在提交并推送最新更新到 GitHub Pages...
git add .
git commit -m "update dorm app"
git push origin main
echo.
echo 推送完成！等待约 30-60 秒，线上网址就会自动更新。
pause

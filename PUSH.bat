@echo off
cd /d "%~dp0"
echo Uploading the corrected HAVOK website to GitHub...
git add -A
git commit -m "HAVOK site: restore db helper, HAVOK keys, dynamic AIO build route"
git push
echo.
echo Done. Vercel will rebuild automatically.
pause

@echo off
chcp 65001 >nul
cd /d "%~dp0"
for /f "delims=" %%L in ('node donggoi.js %* ^| findstr /v "__OUT__"') do echo %%L
for /f "tokens=* delims=" %%F in ('dir /b /o-d GUI_CHAT_*.zip 2^>nul') do (
  explorer /select,"%~dp0%%F"
  goto :done
)
:done
echo.
pause

@echo off
cd /d "%~dp0"
if exist "D:\node.exe" (
  "D:\node.exe" server.js
) else (
  python server.py
)
pause

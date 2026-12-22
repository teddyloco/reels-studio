@echo off
chcp 65001 >nul
"%~dp0runtime\bin\node.exe" "%~dp0launcher.mjs" %*
if errorlevel 1 pause

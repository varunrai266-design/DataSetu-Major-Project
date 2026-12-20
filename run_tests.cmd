@echo off
cd /d "%~dp0"
node test.mjs && node test-enterprise.mjs && node test-quality.mjs
pause

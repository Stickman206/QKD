@echo off
echo Starting Interview AI Frontend...

REM Install dependencies
echo Installing dependencies...
call npm install

REM Start dev server
echo Starting dev server on http://localhost:3000
call npm run dev

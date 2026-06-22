@echo off
echo Starting Interview AI Backend...

REM Create virtual environment if not exists
if not exist "venv" (
    echo Creating virtual environment...
    python -m venv venv
)

REM Activate virtual environment
call venv\Scripts\activate.bat

REM Install dependencies
echo Installing dependencies...
pip install -r requirements.txt -q

REM Start server
echo Starting server on http://localhost:8000
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

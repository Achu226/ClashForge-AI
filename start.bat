@echo off
rem ClashForge AI War Room: one click installs what is missing, then starts the backend for the phone bubble.
rem Safe to run again: every step skips what is already done. First run downloads ~8 GB (local models).
setlocal
cd /d "%~dp0"
title ClashForge AI War Room
set "PATH=%PATH%;%LOCALAPPDATA%\Microsoft\WinGet\Links;%LOCALAPPDATA%\Programs\Ollama;%USERPROFILE%\.local\bin;%LOCALAPPDATA%\Android\Sdk\platform-tools"

echo.
echo === 1/7 Tools (winget: uv, Ollama, Android platform-tools) ===
where winget >nul 2>nul || (echo winget is missing: install "App Installer" from the Microsoft Store, then run this again. & goto :fail)
where uv >nul 2>nul || winget install -e --id astral-sh.uv || goto :fail
where ollama >nul 2>nul || winget install -e --id Ollama.Ollama || goto :fail
where adb >nul 2>nul || winget install -e --id Google.PlatformTools || echo adb not installed: the phone link over USB will not work.
where cloudflared >nul 2>nul || if exist "%ProgramFiles(x86)%\cloudflared\cloudflared.exe" (echo cloudflared found.) else winget install -e --id Cloudflare.cloudflared || echo cloudflared not installed: the phone works over USB only.

echo.
echo === 2/7 Settings (.env) ===
if not exist ".env" (
  copy /y ".env.example" ".env" >nul
  echo Created .env from .env.example. Add your Clash of Clans API key to COC_API_TOKEN for the account link.
) else echo .env already there, kept as is.

echo.
echo === 3/7 Ollama speed settings (user variables) ===
setx OLLAMA_NUM_PARALLEL 2 >nul
setx OLLAMA_FLASH_ATTENTION 1 >nul
setx OLLAMA_KEEP_ALIVE 2h >nul
set "OLLAMA_NUM_PARALLEL=2" & set "OLLAMA_FLASH_ATTENTION=1" & set "OLLAMA_KEEP_ALIVE=2h"
ollama list >nul 2>nul || (start "Ollama" /min ollama serve & timeout /t 5 /nobreak >nul)
ollama list >nul 2>nul || (echo Ollama is not answering. Start the Ollama app, then run this again. & goto :fail)

echo.
echo === 4/7 Base models (first time ~8 GB) ===
for %%m in (qwen3.5:4b qwen3:4b llama3.2:3b) do (
  ollama show %%m >nul 2>nul || ollama pull %%m || goto :fail
)

echo.
echo === 5/7 Python backend (uv) ===
if not exist "backend\.venv\Scripts\python.exe" (uv venv backend\.venv --python 3.13 || goto :fail)
uv pip install --quiet --python backend\.venv\Scripts\python.exe -r backend\requirements.txt || goto :fail

echo.
echo === 6/7 War Room agent models (coc-*) ===
ollama show coc-tactician >nul 2>nul && ollama show coc-scout >nul 2>nul && ollama show coc-critic >nul 2>nul && goto :models_ok
backend\.venv\Scripts\python.exe ollama\make_dataset.py || goto :fail
powershell -NoProfile -ExecutionPolicy Bypass -File ollama\build.ps1 || goto :fail
:models_ok
if not exist "models\coc_defenses.onnx" echo Warning: models\coc_defenses.onnx missing: the Scout falls back to the slower vision model.
rem Base layout pictures come from clashofclans-layouts.com on first run (not stored in the repo); ~1 min, then rated.
if not exist "data\layouts\th12" (backend\.venv\Scripts\python.exe backend\scripts\fetch_layouts.py && backend\.venv\Scripts\python.exe backend\scripts\rate_layouts.py) || echo Base layouts not downloaded: the Bases tab will be empty. Run start.bat again later.

echo.
echo === 7/7 Phone link and backend ===
adb devices 2>nul | findstr /r /c:"device$" >nul && (adb reverse tcp:8000 tcp:8000 >nul && echo Phone on USB: linked, the bubble can reach the War Room.) || echo No phone on USB: plug it in, allow USB debugging, then run: adb reverse tcp:8000 tcp:8000
echo Internet tunnel for the phone away from USB: opens in its own window (pair once: phone on USB, open the app).
start "War Room tunnel" /min backend\.venv\Scripts\python.exe backend\scripts\tunnel.py
echo Starting the War Room on http://127.0.0.1:8000  (close this window to stop it)
cd backend
.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir . --port 8000
goto :eof

:fail
echo.
echo Setup stopped. Read the message above, fix it, and run start.bat again.
pause
exit /b 1

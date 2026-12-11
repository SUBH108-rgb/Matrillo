@echo off
setlocal
for %%I in ("%~dp0..\Backend-Production") do set "BACKEND_DIR=%%~fI"

if not exist "%BACKEND_DIR%\server.js" (
  echo Backend-Production folder nahi mila. Dono project folders ko sibling rakhein.
  pause
  exit /b 1
)
if not exist "%BACKEND_DIR%\.env" (
  echo Backend-Production\.env missing hai.
  echo .env.example ko .env me copy karke MONGO_URI aur JWT_SECRET set karein.
  pause
  exit /b 1
)
if not exist "%BACKEND_DIR%\node_modules\express\package.json" (
  echo Dependencies install nahi hain. Backend-Production me npm install chalayein.
  pause
  exit /b 1
)

powershell -NoProfile -Command "try { $r = Invoke-RestMethod 'http://127.0.0.1:8000/api/health' -TimeoutSec 2; if ($r.service -eq 'Matrillo API') { exit 0 }; exit 2 } catch { if ($_.Exception.Response) { exit 2 }; exit 1 }" >nul 2>&1
if errorlevel 2 (
  echo Port 8000 par doosra server chal raha hai. Use band karke Matrillo dobara kholein.
  pause
  exit /b 1
)
if errorlevel 1 start "Matrillo MongoDB server" /D "%BACKEND_DIR%" cmd /k "npm start"

echo MongoDB backend start hone ka intezar karein...
powershell -NoProfile -Command "$deadline = (Get-Date).AddSeconds(30); do { try { $health = Invoke-RestMethod 'http://127.0.0.1:8000/api/health' -TimeoutSec 2; if ($health.service -eq 'Matrillo API') { exit 0 } } catch {}; Start-Sleep -Milliseconds 500 } while ((Get-Date) -lt $deadline); exit 1" >nul 2>&1
if errorlevel 1 (
  echo Backend health check fail hua. Server window me MongoDB ya .env error dekhein.
  pause
  exit /b 1
)
start "" "http://127.0.0.1:8000/"
endlocal
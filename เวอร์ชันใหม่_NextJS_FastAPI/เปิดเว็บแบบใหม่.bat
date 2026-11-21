@echo off
chcp 65001 >nul
echo ====================================================================
echo กำลังเปิดระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9 (เวอร์ชันใหม่)
echo Frontend: Next.js 14 (http://localhost:3000)
echo Backend : FastAPI    (http://127.0.0.1:8000/docs)
echo ====================================================================
start "FastAPI Backend (:8000)" cmd /k "cd /d "%~dp0" && python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000"
start "Next.js Frontend (:3000)" cmd /k "cd /d "%~dp0frontend" && npm run dev"
timeout /t 4 /nobreak >nul
start "" "http://localhost:3000"

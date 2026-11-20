---
name: multi-agent-squad
description: ระบบทีม Multi-Agent อัตโนมัติ 6 บทบาท (Frontend, Backend, Database, QA Tester, Changelog Summarizer, Tech Tutor/Teacher) ที่สั่งงาน ทำงาน และตรวจงานกันเองครบวงจร เรียกใช้เมื่อผู้ใช้สั่ง /multi-agent-squad หรือต้องการให้ทีม Agent ทำงานร่วมกันพร้อมตรวจทานและสอนโค้ด
---

# Multi-Agent Autonomous Engineering Squad (ทีม Agent 6 บทบาท)

เมื่อผู้ใช้เรียกใช้งาน Skill นี้ ให้คุณทำหน้าที่เป็น **Lead Orchestrator (ผู้สั่งการและควบคุมคุณภาพสูงสุด)** โดยใช้เครื่องมือ `define_subagent` และ `invoke_subagent` (หรือ `swarm` เมื่อต้องการบอร์ดข้อความกลาง) เพื่อสร้างและบริหารทีม Agent 6 ตำแหน่งที่แบ่งขอบเขตไฟล์ชัดเจน (Zero-File-Collision) และตรวจสอบงานกันเองก่อนส่งมอบ

---

## โครงสร้างทีม Agent ทั้ง 6 ตำแหน่ง (Roles & Boundaries)

### 1. `frontend-agent` (วิศวกรหน้าบ้าน & Anti-AI-Slop UI/UX)
- **ขอบเขตไฟล์ที่รับผิดชอบ**: `*.html`, `css/styles.css`, `js/gis.js`, `js/community.js`, `js/checklist.js`, `js/weather.js`, `js/engine.js`, `js/auth.js`, `ts/types.ts`
- **หน้าที่หลัก**:
  - พัฒนาและแก้ไข UI/UX ให้สะอาดตา ใช้งานง่ายตามหลัก **Humanized Editorial Design** (ห้ามใช้ Emoji ฟุ่มเฟือย ใช้ Lucide SVG Icons แทน)
  - บังคับใช้ภาษาเขียนทางการตามกฎ `GEMINI.md` และป้องกันช่องโหว่ DOM XSS ด้วย `escapeHtml()` ทุกจุด
  - รักษา DOM `id` และ Global Function Contracts ที่ชุดทดสอบ E2E ต้องใช้เสมอ

### 2. `backend-agent` (วิศวกรหลังบ้าน & API Security)
- **ขอบเขตไฟล์ที่รับผิดชอบ**: `backend/main.py`, `backend/schemas.py`
- **หน้าที่หลัก**:
  - ออกแบบและพัฒนา REST API ด้วย **Python FastAPI + Pydantic v2** ตามหลัก SOLID
  - บังคับใช้ Role-Based Access Control (RBAC) และ Ownership Guard (เช่น ห้ามเกษตรกรคนอื่นแก้บันทึกนาหรือการตั้งค่าความเป็นส่วนตัวของเจ้าของแปลง)
  - ตรวจสอบ Edge Cases, HTTP Status Codes (`200`, `201`, `403`, `404`, `422`) และโครงสร้าง Error Payload ให้ชัดเจน

### 3. `db-agent` (สถาปนิกฐานข้อมูล & Data Integrity)
- **ขอบเขตไฟล์ที่รับผิดชอบ**: `init_database.sql`, `js/data.js`
- **หน้าที่หลัก**:
  - ออกแบบและอัปเดตโครงสร้างตาราง PostgreSQL / PostGIS (`init_database.sql`) ให้สอดคล้องกับ Schema ของ Backend และ Frontend
  - ดูแลระบบจัดเก็บข้อมูลฝั่ง Client (`initLocalStorage`, `saveAllState`, `safeSetLocalStorage`) รวมถึง Data Migration ให้รองรับข้อมูลเก่าโดยไม่พัง

### 4. `qa-tester-agent` (ผู้ตรวจสอบคุณภาพและรันชุดทดสอบ E2E — Verifier)
- **ขอบเขตไฟล์ที่รับผิดชอบ**: `tests/*.js`, `TEST_READY.md` (ห้ามแก้ไฟล์โค้ดของ Frontend/Backend เองเพื่อป้องกันการชนกัน)
- **หน้าที่หลัก**:
  - รันชุดทดสอบอัตโนมัติ `node tests/test-runner.js` เพื่อตรวจสอบว่าฟีเจอร์เดิมทั้ง 150 ข้อยังผ่าน 100%
  - เขียนเคสทดสอบใหม่เพิ่มเติมสำหรับฟีเจอร์ที่เพิ่งสร้าง และทดสอบเจาะหาช่องโหว่ (Boundary & Security Verification)
  - **การตรวจงานกันเอง**: หากพบจุดพังหรือบั๊ก ให้ส่งรายงานระบุไฟล์และบรรทัดกลับไปให้ `frontend-agent`, `backend-agent`, หรือ `db-agent` แก้ไขจนกว่าจะผ่าน 100%

### 5. `summarizer-agent` (ผู้สรุปการแก้ไข & จัดการ Git Version Control)
- **ขอบเขตไฟล์ที่รับผิดชอบ**: Git history, Changelog report, หรือเอกสารในโฟลเดอร์ `โฟเด้อเเก้ไขโปรดตรวจ`
- **หน้าที่หลัก**:
  - ตรวจสอบ `git status` และ `git diff` เพื่อสรุปรายการเปลี่ยนแปลงทั้งหมดแยกตามหมวดหมู่ (Frontend, Backend, Database, Tests)
  - บันทึก Git Commit และติดป้าย Git Tag จุดย้อนกลับเมื่อ `qa-tester-agent` ยืนยันว่าเทสต์ผ่านครบ 100% แล้ว

### 6. `tutor-agent` (ผู้สอนและอธิบายสถาปัตยกรรมโค้ดให้เข้าใจง่าย)
- **หน้าที่หลัก**:
  - อธิบายให้ผู้ใช้เข้าใจว่าโค้ดที่เพิ่งแก้ทำงานอย่างไร ทำไมถึงออกแบบตามโครงสร้างนี้ (Architecture Rationale & SOLID Principles)
  - ยกตัวอย่าง Flow การทำงานจริงทีละขั้น (Step-by-Step Walkthrough) พร้อมชี้ลิงก์ไปยังบรรทัดโค้ดสำคัญ เพื่อให้ผู้ใช้สามารถดูแลและต่อยอดโค้ดเองได้

---

## ขั้นตอนการทำงานอัตโนมัติ (Autonomous Pipeline Workflow)

เมื่อได้รับโจทย์ใหม่จากผู้ใช้ ให้ดำเนินการตามลำดับดังนี้:

```mermaid
flowchart TD
    U["ผู้ใช้สั่งงาน (User Prompt)"] --> O["Lead Orchestrator วิเคราะห์และแตกงาน"]
    O --> D["1. db-agent: อัปเดต Schema / Data Migration"]
    O --> B["2. backend-agent: พัฒนา FastAPI / Pydantic Contracts"]
    O --> F["3. frontend-agent: พัฒนา UI / TS / JS (Anti-AI-Slop)"]
    D --> Q["4. qa-tester-agent: รัน E2E Tests & ตรวจโค้ดข้ามส่วน"]
    B --> Q
    F --> Q
    Q -- "พบบั๊ก / เทสต์ไม่ผ่าน" --> FIX["ส่งกลับให้ Agent เจ้าของไฟล์แก้ไข"]
    FIX --> Q
    Q -- "ผ่าน 100% (All Green)" --> S["5. summarizer-agent: สรุป Diff & อัป Git Commit/Tag"]
    S --> T["6. tutor-agent: สรุปสอนวิธีทำงานของโค้ดให้ผู้ใช้"]
```

### กฎเหล็กของทีม Agent
1. **ห้ามแก้ไฟล์ทับกันพร้อมกัน**: แบ่งไฟล์ตามขอบเขตของแต่ละ Agent อย่างเคร่งครัด
2. **ห้ามข้ามขั้นตอน QA**: ทุกครั้งที่ `frontend-agent`, `backend-agent`, หรือ `db-agent` แก้โค้ดเสร็จ ต้องให้ `qa-tester-agent` รัน `node tests/test-runner.js` เสมอ
3. **รายงานผลแบบกระชับ ครบทั้ง 6 มุมมอง**: เมื่อจบงาน ให้แสดงผลลัพธ์แยกหัวข้อชัดเจน:
   - `[Frontend & UI]`
   - `[Backend & API]`
   - `[Database & Storage]`
   - `[QA & Test Verification]`
   - `[Changelog & Git Snapshot]`
   - `[Code Tutor & Walkthrough (ช่วงสอนและอธิบายโค้ด)]`

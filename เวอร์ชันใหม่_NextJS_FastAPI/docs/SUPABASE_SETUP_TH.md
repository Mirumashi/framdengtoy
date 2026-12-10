# คู่มือเชื่อมต่อ Supabase ครบวงจร (ฐานข้อมูล + รูปภาพ + Google Login)

ระบบถูกเตรียมโค้ดไว้ให้รองรับ **2 โหมดอัตโนมัติ**:
- **ก่อนใส่คีย์ Supabase (ค่าเริ่มต้นตอนนี้):** ทำงานบนฐานข้อมูลสำรอง `backend/thunglom.db` (SQLite) ได้ครบทุกฟีเจอร์ ไม่พังแม้ไม่มีอินเทอร์เน็ต
- **หลังใส่คีย์ Supabase:** ซิงค์ข้อมูลทั้ง 11 ตารางขึ้น PostgreSQL, อัปโหลดรูปภาพขึ้น Supabase Storage (`thunglom-media`), เปิดหน้าล็อกอิน Google OAuth ของจริง และยังเก็บ `thunglom.db` เป็นตัวสำรองอัตโนมัติ

---

## ขั้นตอนที่ 1: สร้างโปรเจกต์บน Supabase และสร้างตาราง (2 นาที)
1. เข้าเว็บ [https://supabase.com](https://supabase.com) กด **New project** ตั้งชื่อโปรเจกต์ เลือกโซนใกล้ไทย (`Southeast Asia - Singapore`) แล้วตั้งรหัสผ่านฐานข้อมูล
2. เมื่อโปรเจกต์สร้างเสร็จ ไปที่เมนูซ้าย **`SQL Editor`** -> กด **`New query`**
3. เปิดไฟล์ [`backend/supabase_schema.sql`](./backend/supabase_schema.sql) คัดลอกโค้ดทั้งหมดไปวาง แล้วกดปุ่ม **`Run`**
   - คำสั่งนี้จะสร้างตารางทั้ง 11 ตาราง เปิดระบบความปลอดภัย (RLS) และสร้างถังเก็บรูปภาพ `thunglom-media` ให้อัตโนมัติ

---

## ขั้นตอนที่ 2: เปิดใช้งานล็อกอินด้วย Google (ตามคลิป)
1. ในหน้า Supabase ไปที่เมนูซ้าย **`Authentication`** -> **`Providers`** -> เลือก **`Google`** -> กดเปิดสวิตช์ **Enable Sign in with Google** แล้วคัดลอก **`Callback URL (for OAuth)`** เก็บไว้
2. ไปที่ [Google Cloud Console](https://console.cloud.google.com/apis/credentials):
   - ตั้งค่า **OAuth consent screen** (เลือก External -> กรอกชื่อแอปและอีเมล)
   - กด **`Create Credentials`** -> **`OAuth client ID`** -> เลือก **`Web application`**
   - ช่อง **Authorized JavaScript origins** ใส่ `http://localhost:3000`
   - ช่อง **Authorized redirect URIs** วาง **`Callback URL`** ที่คัดลอกมาจาก Supabase
   - กดสร้าง แล้วคัดลอก **`Client ID`** และ **`Client Secret`** กลับมาวางในหน้า Google Provider ของ Supabase แล้วกด **Save**
3. ในหน้า Supabase ไปที่ **`Authentication`** -> **`URL Configuration`**:
   - ช่อง **Site URL** ใส่ `http://localhost:3000`
   - ช่อง **Redirect URLs** กด **Add URL** แล้วใส่ `http://localhost:3000/auth/callback` จากนั้นกด **Save**

---

## ขั้นตอนที่ 3: นำคีย์มาใส่ในโปรเจกต์
ไปที่เมนู **`Project Settings` (รูปเฟือง)** -> **`API`** ใน Supabase เพื่อคัดลอกคีย์ 3 ตัว:

### 3.1 ไฟล์ฝั่งหลังบ้าน `backend/.env` (คัดลอกจาก `backend/.env.example`)
```env
SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOi... (คีย์ช่อง anon public)
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOi... (คีย์ช่อง service_role secret)
SUPABASE_STORAGE_BUCKET=thunglom-media
```

### 3.2 ไฟล์ฝั่งหน้าบ้าน `frontend/.env.local` (คัดลอกจาก `frontend/.env.local.example`)
```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi... (คีย์ช่อง anon public)
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

---

## ขั้นตอนที่ 4: โอนข้อมูลปัจจุบันจาก SQLite ขึ้น Supabase
เลือกทำวิธีใดวิธีหนึ่งได้ทันที:
- **วิธีผ่านหน้าเว็บแอดมิน:** เข้าหน้า `/admin` -> แท็บ **`ประวัติ & สำรองข้อมูล`** -> กดปุ่ม **`โอนข้อมูลขึ้น Supabase`**
- **วิธีผ่านคำสั่ง Terminal:** รันคำสั่งจากโฟลเดอร์โปรเจกต์หลัก
  ```powershell
  python -m backend.migrate_to_supabase
  ```
ระบบจะโอนข้อมูลแปลงนา บันทึกทำนา หมุดบริการ เรื่องร้องเรียน บัญชีผู้ใช้ และอัปโหลดรูปภาพเดิมทั้งหมดขึ้น Supabase Cloud ทันที

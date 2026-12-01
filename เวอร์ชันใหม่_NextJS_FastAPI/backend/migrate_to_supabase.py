"""
สคริปต์โอนข้อมูลจากฐานข้อมูล SQLite ปัจจุบัน (backend/thunglom.db) ขึ้น Supabase Cloud
พร้อมอัปโหลดรูปภาพ Base64 ทั้งหมดขึ้น Supabase Storage Bucket (`thunglom-media`) อัตโนมัติ

วิธีรัน (จากโฟลเดอร์โปรเจกต์ `เวอร์ชันใหม่_NextJS_FastAPI`):
    python -m backend.migrate_to_supabase
"""

from __future__ import annotations

import json
import sys

from backend import storage, supabase_bridge


def main() -> int:
    db_path = storage.init_db()
    status = supabase_bridge.get_storage_status(db_path)
    print(f"[ThungLom Supabase Migrator] SQLite ต้นทาง: {db_path}")
    if not status["supabase_configured"]:
        print(
            "\n[!] ยังไม่ได้ตั้งค่าคีย์ Supabase ในไฟล์ backend/.env\n"
            "    กรุณาคัดลอก backend/.env.example เป็น backend/.env แล้วใส่ค่า:\n"
            "      - SUPABASE_URL=https://<project-ref>.supabase.co\n"
            "      - SUPABASE_ANON_KEY=<anon-public-key>\n"
            "      - SUPABASE_SERVICE_ROLE_KEY=<service-role-secret-key>\n"
            "    จากนั้นรันคำสั่งนี้อีกครั้ง (หรือกดปุ่ม 'โอนข้อมูลขึ้น Supabase' ในหน้า /admin)"
        )
        return 1

    print(f"[ThungLom Supabase Migrator] กำลังโอนข้อมูลไปยัง {status['supabase_url_host']} ...")
    try:
        result = supabase_bridge.sync_all_sqlite_to_supabase(db_path)
    except Exception as exc:
        print(f"\n[ERROR] โอนข้อมูลไม่สำเร็จ: {exc}")
        print(
            "คำแนะนำ: ตรวจสอบว่ารันไฟล์ backend/supabase_schema.sql ใน Supabase SQL Editor แล้วหรือยัง"
        )
        return 2

    print("\n[SUCCESS] " + result["message"])
    print(json.dumps(result["synced_counts"], ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())

"""
Supabase Cloud Bridge (PostgreSQL via PostgREST + Supabase Storage + Supabase Auth Verification)
รองรับการทำงานแบบ Dual-Mode:
- เมื่อตั้งค่า SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY ใน backend/.env -> ซิงค์ฐานข้อมูลและอัปโหลดรูปขึ้น Supabase Cloud อัตโนมัติ พร้อมเก็บ SQLite เป็นโหมดสำรองเมื่อเน็ตหลุด
- เมื่อยังไม่ได้ตั้งค่าคีย์ -> ทำงานบน SQLite ในเครื่อง (thunglom.db) ตามปกติ 100% โดยไม่พัง
"""

from __future__ import annotations

import base64
import hashlib
import json
import os
import re
import sqlite3
import threading
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Set, Tuple

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT_DIR = BACKEND_DIR.parent

# (table_name, primary_key_column, image_columns_for_storage_upload)
# เรียงลำดับตารางหลักก่อนตารางลูกที่มี Foreign Key
TABLE_SPECS: List[Tuple[str, str, List[str]]] = [
    ("rice_varieties", "code", []),
    ("rice_variety_requests", "id", []),
    ("user_accounts", "user_id", ["avatar_url", "pending_avatar_url"]),
    ("plots", "id", ["profile_photo"]),
    ("plot_size_requests", "id", []),
    ("activity_logs", "id", ["photo_url"]),
    ("log_subnotes", "id", []),
    ("activity_log_share_requests", "id", []),
    ("issue_reports", "id", ["photo_url"]),
    ("service_pins", "id", ["photo_url"]),
    ("plot_edit_history", "history_id", []),
    ("system_audit_logs", "id", []),
    ("rice_market_state", "id", []),
    ("note_folders", "id", []),
    ("quick_notes", "id", []),
    ("scheduled_alerts", "id", []),
]

TABLE_SPEC_MAP: Dict[str, Tuple[str, List[str]]] = {
    t: (pk, imgs) for t, pk, imgs in TABLE_SPECS
}

_THREAD_LOCAL = threading.local()
_BUCKET_CHECKED = False


def load_dotenv_files(override: bool = False) -> None:
    """โหลดตัวแปรจาก backend/.env และ .env รากโปรเจกต์โดยไม่ต้องพึ่งไลบรารีภายนอก"""
    for env_file in (BACKEND_DIR / ".env", PROJECT_ROOT_DIR / ".env"):
        if not env_file.is_file():
            continue
        try:
            for raw_line in env_file.read_text(encoding="utf-8").splitlines():
                line = raw_line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, val = line.split("=", 1)
                key = key.strip()
                val = val.strip()
                if len(val) >= 2 and val[0] == val[-1] and val[0] in ("'", '"'):
                    val = val[1:-1]
                if not key:
                    continue
                if not val and os.environ.get(key):
                    # ค่าว่างใน .env ห้ามลบค่าที่ส่งมาจาก environment จริง (เช่นคีย์ลับจาก vault)
                    continue
                if override or key not in os.environ or not os.environ.get(key):
                    os.environ[key] = val
        except Exception:
            pass


load_dotenv_files()


def get_supabase_url() -> str:
    url = (
        os.environ.get("SUPABASE_URL")
        or os.environ.get("NEXT_PUBLIC_SUPABASE_URL")
        or ""
    ).strip().rstrip("/")
    if not url or "your-project-id" in url or not url.startswith("http"):
        return ""
    return url


def get_supabase_service_key() -> str:
    key = (os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or "").strip()
    if not key or "your-service-role" in key:
        return ""
    return key


def get_supabase_anon_key() -> str:
    key = (
        os.environ.get("SUPABASE_ANON_KEY")
        or os.environ.get("NEXT_PUBLIC_SUPABASE_ANON_KEY")
        or ""
    ).strip()
    if not key or "your-anon" in key:
        return ""
    return key


def get_storage_bucket() -> str:
    return (os.environ.get("SUPABASE_STORAGE_BUCKET") or "thunglom-media").strip() or "thunglom-media"


def is_supabase_configured() -> bool:
    load_dotenv_files(override=False)
    return bool(get_supabase_url() and get_supabase_service_key())


def is_supabase_auth_configured() -> bool:
    load_dotenv_files(override=False)
    return bool(get_supabase_url() and (get_supabase_anon_key() or get_supabase_service_key()))


def get_storage_status(sqlite_path: Path) -> Dict[str, Any]:
    load_dotenv_files(override=True)
    configured = is_supabase_configured()
    url = get_supabase_url()
    host = urllib.parse.urlparse(url).netloc if url else ""
    return {
        "supabase_configured": configured,
        "active_mode": "SUPABASE_CLOUD_WITH_SQLITE_FALLBACK" if configured else "SQLITE_FALLBACK",
        "active_mode_label": (
            "เชื่อมต่อ Supabase Cloud + สำรอง SQLite อัตโนมัติ"
            if configured
            else "โหมดสำรอง SQLite ในเครื่อง (รอตั้งค่าคีย์ Supabase)"
        ),
        "supabase_url_host": host,
        "storage_bucket": get_storage_bucket(),
        "sqlite_path": sqlite_path.name,
    }


def is_internal_sync_active() -> bool:
    return bool(getattr(_THREAD_LOCAL, "in_sync", False))


def _rest_headers(extra: Optional[Dict[str, str]] = None) -> Dict[str, str]:
    svc_key = get_supabase_service_key()
    headers = {
        "apikey": svc_key,
        "Authorization": f"Bearer {svc_key}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    if extra:
        headers.update(extra)
    return headers


def _ensure_bucket_exists() -> None:
    global _BUCKET_CHECKED
    if _BUCKET_CHECKED or not is_supabase_configured():
        return
    base_url = get_supabase_url()
    bucket = get_storage_bucket()
    payload = json.dumps(
        {
            "id": bucket,
            "name": bucket,
            "public": True,
            "file_size_limit": 5242880,
            "allowed_mime_types": ["image/jpeg", "image/png", "image/webp"],
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        f"{base_url}/storage/v1/bucket",
        data=payload,
        headers=_rest_headers(),
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=6):
            pass
        _BUCKET_CHECKED = True
    except urllib.error.HTTPError as exc:
        # 409 = มี bucket อยู่แล้ว
        if exc.code in (200, 201, 400, 409):
            _BUCKET_CHECKED = True
    except Exception:
        pass


def upload_data_url_if_configured(raw_value: Optional[str], folder: str = "uploads") -> Optional[str]:
    """
    หากค่าเป็น Base64 Data URL และตั้งค่า Supabase ไว้แล้ว จะอัปโหลดไฟล์ขึ้น Supabase Storage
    แล้วคืนค่า Public HTTPS URL แทน (หากออฟไลน์หรือยังไม่ได้ตั้งค่า จะคืนค่าเดิมอย่างปลอดภัย)
    """
    if not raw_value:
        return raw_value
    val = raw_value.strip()
    if not val.startswith("data:image/") or not is_supabase_configured():
        return raw_value

    match = re.match(
        r"^data:(image/(?:jpeg|png|webp));base64,(.+)$",
        val,
        flags=re.IGNORECASE | re.DOTALL,
    )
    if not match:
        return raw_value

    mime = match.group(1).lower()
    ext_map = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
    ext = ext_map.get(mime, "jpg")

    try:
        binary = base64.b64decode(match.group(2).strip(), validate=False)
    except Exception:
        return raw_value

    digest = hashlib.sha256(binary).hexdigest()[:24]
    clean_folder = re.sub(r"[^a-zA-Z0-9_-]", "", folder) or "uploads"
    object_path = f"{clean_folder}/{digest}.{ext}"

    base_url = get_supabase_url()
    bucket = get_storage_bucket()
    svc_key = get_supabase_service_key()

    _ensure_bucket_exists()

    upload_url = f"{base_url}/storage/v1/object/{bucket}/{object_path}"
    req = urllib.request.Request(
        upload_url,
        data=binary,
        headers={
            "apikey": svc_key,
            "Authorization": f"Bearer {svc_key}",
            "Content-Type": mime,
            "x-upsert": "true",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10):
            return f"{base_url}/storage/v1/object/public/{bucket}/{object_path}"
    except Exception:
        return raw_value


def verify_supabase_access_token(access_token: str) -> Dict[str, Any]:
    """ตรวจสอบ Access Token ของ Supabase Auth (หลังผ่าน Google OAuth) กับเซิร์ฟเวอร์ Supabase"""
    load_dotenv_files(override=False)
    base_url = get_supabase_url()
    api_key = get_supabase_anon_key() or get_supabase_service_key()
    if not base_url or not api_key:
        raise ValueError("ยังไม่ได้ตั้งค่า SUPABASE_URL หรือ SUPABASE_ANON_KEY ในระบบหลังบ้าน")

    req = urllib.request.Request(
        f"{base_url}/auth/v1/user",
        headers={
            "apikey": api_key,
            "Authorization": f"Bearer {access_token.strip()}",
            "Accept": "application/json",
        },
        method="GET",
    )
    with urllib.request.urlopen(req, timeout=6) as resp:
        user_obj = json.loads(resp.read().decode("utf-8"))

    meta = user_obj.get("user_metadata") or {}
    app_meta = user_obj.get("app_metadata") or {}
    email = (user_obj.get("email") or meta.get("email") or "").strip().lower()
    name = (
        meta.get("full_name")
        or meta.get("name")
        or (email.split("@")[0] if email else "")
    ).strip()
    avatar_url = (meta.get("avatar_url") or meta.get("picture") or "").strip()
    return {
        "sub": user_obj.get("id") or "",
        "email": email,
        "name": name,
        "avatar_url": avatar_url,
        "provider": str(app_meta.get("provider") or "google").upper(),
    }


def _fetch_remote_rows(table: str, select_expr: str = "*", timeout: float = 8.0) -> Optional[List[Dict[str, Any]]]:
    if not is_supabase_configured():
        return None
    base_url = get_supabase_url()
    encoded_select = urllib.parse.quote(select_expr, safe="*,\"")
    url = f"{base_url}/rest/v1/{table}?select={encoded_select}"
    req = urllib.request.Request(url, headers=_rest_headers(), method="GET")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        return data if isinstance(data, list) else []


def _upsert_remote_rows(table: str, pk_col: str, rows: Sequence[Dict[str, Any]], timeout: float = 10.0) -> None:
    if not rows or not is_supabase_configured():
        return
    base_url = get_supabase_url()
    url = f"{base_url}/rest/v1/{table}?on_conflict={urllib.parse.quote(pk_col)}"
    headers = _rest_headers({"Prefer": "resolution=merge-duplicates,return=minimal"})
    chunk_size = 100
    for idx in range(0, len(rows), chunk_size):
        batch = list(rows[idx : idx + chunk_size])
        body = json.dumps(batch, ensure_ascii=False).encode("utf-8")
        req = urllib.request.Request(url, data=body, headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=timeout):
            pass


def _delete_remote_pks(table: str, pk_col: str, pks: Iterable[str], timeout: float = 8.0) -> None:
    pk_list = [str(p) for p in pks if p is not None and str(p) != ""]
    if not pk_list or not is_supabase_configured():
        return
    base_url = get_supabase_url()
    for idx in range(0, len(pk_list), 50):
        chunk = pk_list[idx : idx + 50]
        quoted = ",".join('"' + x.replace('"', '\\"') + '"' for x in chunk)
        filter_expr = urllib.parse.quote(f"({quoted})", safe="(),\"\\")
        url = f"{base_url}/rest/v1/{table}?{urllib.parse.quote(pk_col)}=in.{filter_expr}"
        req = urllib.request.Request(
            url,
            headers=_rest_headers({"Prefer": "return=minimal"}),
            method="DELETE",
        )
        with urllib.request.urlopen(req, timeout=timeout):
            pass


def reconcile_table_to_supabase(
    conn: sqlite3.Connection,
    table: str,
    convert_images: bool = True,
) -> Tuple[int, int]:
    """
    ซิงค์ตารางเดียวจาก SQLite ขึ้น Supabase (แปลงรูป Base64 ขึ้น Storage + Upsert แถวปัจจุบัน + ลบแถวที่ถูกลบ)
    คืนค่า (จำนวนแถวที่ซิงค์, จำนวนรูปที่อัปโหลดขึ้นคลาวด์)
    """
    if table not in TABLE_SPEC_MAP or not is_supabase_configured():
        return 0, 0
    pk_col, img_cols = TABLE_SPEC_MAP[table]
    local_rows = [dict(r) for r in conn.execute(f"SELECT * FROM {table}").fetchall()]
    uploaded_images = 0

    if convert_images and img_cols:
        _THREAD_LOCAL.in_sync = True
        try:
            for row in local_rows:
                updates_for_sqlite: Dict[str, str] = {}
                for col in img_cols:
                    raw_val = row.get(col)
                    if isinstance(raw_val, str) and raw_val.startswith("data:image/"):
                        cloud_url = upload_data_url_if_configured(raw_val, folder=table)
                        if cloud_url and cloud_url != raw_val:
                            row[col] = cloud_url
                            updates_for_sqlite[col] = cloud_url
                            uploaded_images += 1
                if updates_for_sqlite:
                    set_sql = ", ".join(f"{c} = ?" for c in updates_for_sqlite)
                    conn.execute(
                        f"UPDATE {table} SET {set_sql} WHERE {pk_col} = ?",
                        (*updates_for_sqlite.values(), row[pk_col]),
                    )
        finally:
            _THREAD_LOCAL.in_sync = False

    remote_pk_rows = _fetch_remote_rows(table, select_expr=pk_col) or []
    remote_pks: Set[str] = {str(r[pk_col]) for r in remote_pk_rows if pk_col in r}
    local_pks: Set[str] = {str(r[pk_col]) for r in local_rows if pk_col in r}

    removed_pks = remote_pks - local_pks
    if removed_pks:
        _delete_remote_pks(table, pk_col, removed_pks)

    if local_rows:
        _upsert_remote_rows(table, pk_col, local_rows)

    return len(local_rows), uploaded_images


def sync_all_sqlite_to_supabase(db_path: Path) -> Dict[str, Any]:
    """โอนข้อมูลทั้ง 11 ตาราง + รูปภาพจาก SQLite ขึ้น Supabase แบบ Idempotent"""
    load_dotenv_files(override=True)
    if not is_supabase_configured():
        raise RuntimeError(
            "ยังไม่ได้ตั้งค่า SUPABASE_URL และ SUPABASE_SERVICE_ROLE_KEY ในไฟล์ backend/.env"
        )

    synced_counts: Dict[str, int] = {}
    total_uploaded_images = 0

    conn = sqlite3.connect(str(db_path), check_same_thread=False, timeout=15.0)
    conn.row_factory = sqlite3.Row
    try:
        for table, _pk, _imgs in TABLE_SPECS:
            count, img_count = reconcile_table_to_supabase(conn, table, convert_images=True)
            synced_counts[table] = count
            total_uploaded_images += img_count
        conn.commit()
    finally:
        conn.close()

    return {
        "ok": True,
        "synced_counts": synced_counts,
        "uploaded_images": total_uploaded_images,
        "message": (
            f"ซิงค์ข้อมูลขึ้น Supabase สำเร็จครบ {len(synced_counts)} ตาราง "
            f"(อัปโหลดรูปภาพขึ้น Storage {total_uploaded_images} ไฟล์)"
        ),
    }


def pull_supabase_to_sqlite(conn: sqlite3.Connection) -> bool:
    """
    ตอนเปิดเซิร์ฟเวอร์ หากเชื่อมต่อ Supabase ไว้:
    - ถ้าบน Supabase มีข้อมูลแล้ว จะดึงลงมาอัปเดตฐานข้อมูลสำรอง SQLite
    - ถ้าบน Supabase ยังว่างเปล่า (เพิ่งสร้างตารางเสร็จ) จะโอนข้อมูลจาก SQLite ขึ้นไปให้อัตโนมัติ
    """
    if not is_supabase_configured():
        return False

    try:
        remote_users = _fetch_remote_rows("user_accounts", timeout=6.0)
        remote_plots = _fetch_remote_rows("plots", timeout=6.0)
    except Exception:
        # หากยังไม่ได้รัน supabase_schema.sql หรือเน็ตหลุด ให้ใช้ SQLite สำรองต่อทันทีโดยไม่ล่ม
        return False

    if remote_users is None or remote_plots is None:
        return False

    # กรณีเพิ่งรัน supabase_schema.sql เสร็จใหม่ๆ บนคลาวด์ยังว่างเปล่า -> โอนข้อมูลปัจจุบันขึ้นไปเลย
    if len(remote_users) == 0 and len(remote_plots) == 0:
        try:
            for table, _pk, _imgs in TABLE_SPECS:
                reconcile_table_to_supabase(conn, table, convert_images=True)
            return True
        except Exception:
            return False

    # กรณีบน Supabase มีข้อมูลแล้ว -> ดึงลงมาอัปเดต SQLite cache
    _THREAD_LOCAL.in_sync = True
    try:
        conn.execute("PRAGMA foreign_keys = OFF;")
        for table, _pk, _imgs in TABLE_SPECS:
            rows = (
                remote_users
                if table == "user_accounts"
                else remote_plots
                if table == "plots"
                else _fetch_remote_rows(table, timeout=6.0)
            )
            if rows is None:
                continue
            local_cols = [
                r["name"] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()
            ]
            if not local_cols:
                continue
            conn.execute(f"DELETE FROM {table}")
            if not rows:
                continue
            placeholders = ", ".join("?" for _ in local_cols)
            quoted_cols = ", ".join(f'"{c}"' for c in local_cols)
            insert_sql = f"INSERT INTO {table} ({quoted_cols}) VALUES ({placeholders})"
            for r in rows:
                conn.execute(insert_sql, tuple(r.get(c) for c in local_cols))
        conn.execute("PRAGMA foreign_keys = ON;")
        return True
    except Exception:
        conn.execute("PRAGMA foreign_keys = ON;")
        return False
    finally:
        _THREAD_LOCAL.in_sync = False


def schedule_background_table_sync(db_path: Path, touched_tables: Set[str]) -> None:
    """ซิงค์ตารางที่มีการแก้ไขขึ้น Supabase แบบไม่บล็อกคำขอของผู้ใช้"""
    if not touched_tables or not is_supabase_configured() or is_internal_sync_active():
        return

    ordered = [t for t, _pk, _imgs in TABLE_SPECS if t in touched_tables]
    if not ordered:
        return

    def _worker() -> None:
        try:
            conn = sqlite3.connect(str(db_path), check_same_thread=False, timeout=10.0)
            conn.row_factory = sqlite3.Row
            try:
                for t in ordered:
                    reconcile_table_to_supabase(conn, t, convert_images=True)
                conn.commit()
            finally:
                conn.close()
        except Exception:
            # หากเน็ตหลุดชั่วคราว ข้อมูลยังปลอดภัยใน SQLite และจะถูกซิงค์ในรอบถัดไป
            pass

    threading.Thread(target=_worker, daemon=True).start()

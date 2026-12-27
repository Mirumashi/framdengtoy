"""
ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
SQLite Persistence Layer (stdlib sqlite3 + WAL mode + Idempotent Aligned Seeding)
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import secrets
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional, Set

from backend import supabase_bridge

DB_PATH = Path(__file__).resolve().parent / "thunglom.db"

_DML_TABLE_RE = re.compile(
    r"^\s*(?:INSERT(?:\s+OR\s+\w+)?\s+INTO|UPDATE|DELETE\s+FROM)\s+([a-zA-Z0-9_]+)",
    flags=re.IGNORECASE,
)


def resolve_db_path(db_path: Optional[Path] = None) -> Path:
    if db_path is not None:
        return Path(db_path)
    env_path = os.environ.get("THUNGLOM_DB_PATH", "").strip()
    if env_path:
        return Path(env_path)
    return DB_PATH


@contextmanager
def get_conn(
    db_path: Optional[Path] = None,
    _skip_cloud_sync: bool = False,
) -> Iterator[sqlite3.Connection]:
    target = resolve_db_path(db_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    is_primary_db = (
        db_path is None
        and not os.environ.get("THUNGLOM_DB_PATH", "").strip()
        and not _skip_cloud_sync
    )
    track_cloud = (
        is_primary_db
        and supabase_bridge.is_supabase_configured()
        and not supabase_bridge.is_internal_sync_active()
    )
    touched_tables: Set[str] = set()

    conn = sqlite3.connect(str(target), check_same_thread=False, timeout=15.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA busy_timeout = 15000;")

    if track_cloud:
        def _trace_sql(stmt: str) -> None:
            m = _DML_TABLE_RE.match(stmt or "")
            if not m:
                return
            tbl = m.group(1).lower()
            if tbl in supabase_bridge.TABLE_SPEC_MAP:
                touched_tables.add(tbl)
                if stmt.lstrip().upper().startswith("DELETE"):
                    if tbl == "plots":
                        touched_tables.add("activity_logs")
                        touched_tables.add("activity_log_share_requests")
                    elif tbl == "activity_logs":
                        touched_tables.add("activity_log_share_requests")

        conn.set_trace_callback(_trace_sql)

    try:
        yield conn
        conn.commit()
        if track_cloud and touched_tables:
            supabase_bridge.schedule_background_table_sync(target, set(touched_tables))
    except Exception:
        conn.rollback()
        raise
    finally:
        if track_cloud:
            conn.set_trace_callback(None)
        conn.close()


def normalize_visibility_mode_str(raw: Optional[str]) -> str:
    key = (raw or "").strip().upper()
    if key in ("PRIVATE", "PRIVATE_ALL"):
        return "PRIVATE"
    if key in ("GROUP_ONLY", "SELECTIVE"):
        return "GROUP_ONLY"
    return "PUBLIC"


def normalize_shared_with(raw: Any) -> List[str]:
    if not raw:
        return []
    if isinstance(raw, str):
        try:
            parsed = json.loads(raw)
            if isinstance(parsed, list):
                raw = parsed
            else:
                raw = [raw]
        except Exception:
            raw = [part.strip() for part in raw.split(",")]
    result: List[str] = []
    seen = set()
    for item in raw:
        token = str(item or "").strip()
        if not token:
            continue
        key = token.lower()
        if key in seen:
            continue
        seen.add(key)
        result.append(token)
    return result


# =============================================================================
# ข้อมูลเริ่มต้นที่สอดคล้องกันทั้งฝั่ง Backend และ Frontend (Aligned Seeds)
# =============================================================================

SEED_PLOTS: List[Dict[str, Any]] = [
    {
        "id": "PLOT-101-A",
        "member_id": "M-101",
        "user_id": "U-01",
        "owner_name": "นายอานุก",
        "owner_role": "ประธานกลุ่มเมล็ดพันธุ์ข้าว",
        "name": "แปลงนาทุ่งล้อมเหนือ (ริมคลองชลประทาน)",
        "rice_variety": "KDML105",
        "color": "#1b5e20",
        "stroke_color": "#0d3b12",
        "fill_opacity": 0.28,
        "start_date": "2026-06-15",
        "rai": 12,
        "ngan": 3,
        "wah": 0,
        "decimal_rai": 12.75,
        "area_sqm": 20400.0,
        "points": [
            [18.2266, 100.2385],
            [18.2278, 100.2400],
            [18.2263, 100.2412],
            [18.2252, 100.2396],
        ],
        "lock_frame_on_manual_size": True,
        "manual_size_note": "อ้างอิงตามเอกสารโฉนดเลขที่ 48219 ต.ห้วยข้าวก่ำ (เว้นแนวคันดินริมคลอง 1.5 เมตร)",
        "history_visibility": "GROUP_ONLY",
        "profile_photo": "",
    },
    {
        "id": "PLOT-101-B",
        "member_id": "M-101",
        "user_id": "U-01",
        "owner_name": "นายอานุก",
        "owner_role": "ประธานกลุ่มเมล็ดพันธุ์ข้าว",
        "name": "แปลงนาทุ่งล้อมใต้ (โซนดอนกลางทุ่ง)",
        "rice_variety": "RD6",
        "color": "#2e7d32",
        "stroke_color": "#1b5e20",
        "fill_opacity": 0.24,
        "start_date": "2026-06-22",
        "rai": 8,
        "ngan": 2,
        "wah": 0,
        "decimal_rai": 8.5,
        "area_sqm": 13600.0,
        "points": [
            [18.2232, 100.2403],
            [18.2243, 100.2419],
            [18.2228, 100.2428],
            [18.2219, 100.2412],
        ],
        "lock_frame_on_manual_size": True,
        "manual_size_note": "ระบุเนื้อที่ตามแปลงขยายพันธุ์เมล็ดพันธุ์ข้าวชั้นพันธุ์จำหน่าย",
        "history_visibility": "PRIVATE",
        "profile_photo": "",
    },
    {
        "id": "PLOT-102-A",
        "member_id": "M-102",
        "user_id": "U-02",
        "owner_name": "นางสาวดวงใจ ทุ่งล้อม",
        "owner_role": "เกษตรกรผู้ผลิตข้าว",
        "name": "แปลงนาหนองบัวหลวง (แปลงสาธิตลดต้นทุน)",
        "rice_variety": "RD43",
        "color": "#827717",
        "stroke_color": "#524c00",
        "fill_opacity": 0.25,
        "start_date": "2026-07-01",
        "rai": 6,
        "ngan": 0,
        "wah": 0,
        "decimal_rai": 6.0,
        "area_sqm": 9600.0,
        "points": [
            [18.2289, 100.2423],
            [18.2300, 100.2440],
            [18.2285, 100.2448],
            [18.2275, 100.2432],
        ],
        "lock_frame_on_manual_size": False,
        "manual_size_note": "คำนวณพื้นที่ตามพิกัดหมุดดาวเทียมจริง",
        "history_visibility": "PUBLIC",
        "profile_photo": "",
    },
    {
        "id": "PLOT-103-A",
        "member_id": "M-103",
        "user_id": "U-03",
        "owner_name": "นายวัชรา เดชอุปการ",
        "owner_role": "รองประธานกลุ่มเมล็ดพันธุ์ข้าว",
        "name": "แปลงนาห้วยข้าวก่ำตะวันตก (แปลงขยายพันธุ์ กข6)",
        "rice_variety": "RD6",
        "color": "#0277bd",
        "stroke_color": "#01579b",
        "fill_opacity": 0.25,
        "start_date": "2026-06-18",
        "rai": 10,
        "ngan": 2,
        "wah": 0,
        "decimal_rai": 10.5,
        "area_sqm": 16800.0,
        "points": [
            [18.2270, 100.2363],
            [18.2285, 100.2379],
            [18.2266, 100.2392],
            [18.2253, 100.2376],
        ],
        "lock_frame_on_manual_size": True,
        "manual_size_note": "อ้างอิงเอกสารสิทธิ์ น.ส.3 ก. โซนคลองส่งน้ำฝั่งตะวันตก",
        "history_visibility": "GROUP_ONLY",
        "profile_photo": "",
    },
    {
        "id": "PLOT-104-A",
        "member_id": "M-104",
        "user_id": "U-04",
        "owner_name": "นายสมศักดิ์ รักนา",
        "owner_role": "สมาชิกองค์กร",
        "name": "แปลงนาทุ่งล้อมตะวันออก (แปลงอินทรีย์ PGS)",
        "rice_variety": "RICEBERRY",
        "color": "#ad1457",
        "stroke_color": "#880e4f",
        "fill_opacity": 0.24,
        "start_date": "2026-06-25",
        "rai": 7,
        "ngan": 2,
        "wah": 0,
        "decimal_rai": 7.5,
        "area_sqm": 12000.0,
        "points": [
            [18.2255, 100.2450],
            [18.2270, 100.2467],
            [18.2252, 100.2478],
            [18.2239, 100.2462],
        ],
        "lock_frame_on_manual_size": False,
        "manual_size_note": "พื้นที่เพาะปลูกข้าวไรซ์เบอร์รี่อินทรีย์มาตรฐานกลุ่ม",
        "history_visibility": "PUBLIC",
        "profile_photo": "",
    },
    {
        "id": "PLOT-105-A",
        "member_id": "M-105",
        "user_id": "U-05",
        "owner_name": "นายประเสริฐ พะเยา",
        "owner_role": "สมาชิกผู้ผลิตเมล็ดพันธุ์",
        "name": "แปลงนาดอนชัย (แปลงผลิตเมล็ดพันธุ์หลัก)",
        "rice_variety": "KDML105",
        "color": "#e65100",
        "stroke_color": "#bf360c",
        "fill_opacity": 0.24,
        "start_date": "2026-06-14",
        "rai": 9,
        "ngan": 2,
        "wah": 0,
        "decimal_rai": 9.5,
        "area_sqm": 15200.0,
        "points": [
            [18.2216, 100.2437],
            [18.2232, 100.2455],
            [18.2212, 100.2466],
            [18.2200, 100.2449],
        ],
        "lock_frame_on_manual_size": True,
        "manual_size_note": "แปลงผลิตเมล็ดพันธุ์ข้าวขาวดอกมะลิ 105 ชั้นพันธุ์ขยาย",
        "history_visibility": "PRIVATE",
        "profile_photo": "",
    },
]

SEED_ACTIVITY_LOGS: List[Dict[str, Any]] = [
    {
        "id": "LOG-2026-01",
        "plot_id": "PLOT-101-A",
        "date": "2026-07-10",
        "stage": "ระยะเตรียมดินและเพาะกล้า",
        "title": "ตรวจวิเคราะห์ค่าความเป็นกรด-ด่างของดินและไถกลบตอซัง",
        "note": "ค่า pH ดินอยู่ที่ 6.2 เหมาะสมต่อการปักดำพันธุ์ขาวดอกมะลิ 105 ไม่ใช้การเผาตอซังตามเกณฑ์ GAP",
        "done": True,
        "is_public": True,
        "photo_url": "",
        "by": "นายอานุก",
        "likes": 5,
        "liked_by": ["M-102", "M-104"],
    },
    {
        "id": "LOG-2026-02",
        "plot_id": "PLOT-101-A",
        "date": "2026-08-18",
        "stage": "ระยะแตกกอ",
        "title": "บันทึกต้นทุนปุ๋ยอินทรีย์เคมีและสูตรน้ำหมักชีวภาพเฉพาะประจำแปลง",
        "note": "ต้นทุนปุ๋ยล็อตพิเศษ 4,850 บาท และสัดส่วนจุลินทรีย์สังเคราะห์แสง (ข้อมูลต้นทุนภายในเฉพาะเจ้าของแปลง)",
        "done": True,
        "is_public": False,
        "photo_url": "",
        "by": "นายอานุก",
        "likes": 1,
        "liked_by": ["M-101"],
    },
    {
        "id": "LOG-2026-03",
        "plot_id": "PLOT-101-A",
        "date": "2026-09-25",
        "stage": "ระยะตั้งท้องและออกรวง",
        "title": "ตัดถอนพันธุ์ปนครั้งที่ 1 (Roguing) ก่อนระยะข้าวออกรวง",
        "note": "ตรวจพบข้าวแดงและพันธุ์ปนไม่เกินร้อยละ 0.05 ผ่านเกณฑ์มาตรฐานเมล็ดพันธุ์ข้าวชั้นพันธุ์ขยาย",
        "done": True,
        "is_public": True,
        "photo_url": "",
        "by": "นายอานุก",
        "likes": 8,
        "liked_by": ["M-102", "M-103", "M-105"],
    },
    {
        "id": "LOG-2026-05",
        "plot_id": "PLOT-101-A",
        "date": "2026-10-30",
        "stage": "ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์",
        "title": "ระบายน้ำออกจากแปลงและตรวจสอบความชื้นเมล็ดพันธุ์ก่อนเก็บเกี่ยว",
        "note": "กำหนดการต้องดำเนินการก่อนเก็บเกี่ยว 10 วัน เพื่อให้รวงสุกสม่ำเสมอและรถเก็บเกี่ยวเข้าทำงานได้สะดวก",
        "done": False,
        "is_public": True,
        "photo_url": "",
        "by": "นายอานุก",
        "likes": 2,
        "liked_by": ["M-101"],
    },
    {
        "id": "LOG-2026-04",
        "plot_id": "PLOT-101-B",
        "date": "2026-08-05",
        "stage": "ระยะปักดำ",
        "title": "ปักดำต้นกล้าพันธุ์ กข6 อายุกล้า 25 วัน ระยะห่าง 25x25 ซม.",
        "note": "ควบคุมระดับน้ำในแปลง 5 เซนติเมตร เพื่อลดการเจริญเติบโตของวัชพืชใบแคบ",
        "done": True,
        "is_public": True,
        "photo_url": "",
        "by": "นายอานุก",
        "likes": 4,
        "liked_by": ["M-102"],
    },
    {
        "id": "LOG-2026-06",
        "plot_id": "PLOT-101-B",
        "date": "2026-09-10",
        "stage": "ระยะแตกกอ",
        "title": "ตรวจสอบระดับน้ำและใส่ปุ๋ยแต่งหน้าครั้งที่ 1",
        "note": "บันทึกข้อมูลภายในแปลงนาทุ่งล้อมใต้เพื่อควบคุมคุณภาพเมล็ดพันธุ์",
        "done": False,
        "is_public": True,
        "photo_url": "",
        "by": "นายอานุก",
        "likes": 1,
        "liked_by": [],
    },
    {
        "id": "LOG-2026-07",
        "plot_id": "PLOT-102-A",
        "date": "2026-08-12",
        "stage": "ระยะแตกกอ",
        "title": "จัดการน้ำแบบเปียกสลับแห้งเพื่อลดต้นทุนการสูบน้ำ",
        "note": "ระดับน้ำลดลงตามเกณฑ์ ช่วยกระตุ้นการแตกกอและลดความเสี่ยงโรคกาบใบแห้ง",
        "done": True,
        "is_public": True,
        "photo_url": "",
        "by": "นางสาวดวงใจ ทุ่งล้อม",
        "likes": 6,
        "liked_by": ["M-101", "M-104"],
    },
    {
        "id": "LOG-2026-08",
        "plot_id": "PLOT-102-A",
        "date": "2026-09-28",
        "stage": "ระยะตั้งท้องและออกรวง",
        "title": "สำรวจแปลงป้องกันเพลี้ยกระโดดสีน้ำตาลและหนอนกอ",
        "note": "กำหนดตรวจซ้ำในสัปดาห์ถัดไปและบันทึกภาพถ่ายแปลงสาธิต",
        "done": False,
        "is_public": True,
        "photo_url": "",
        "by": "นางสาวดวงใจ ทุ่งล้อม",
        "likes": 2,
        "liked_by": [],
    },
    {
        "id": "LOG-2026-09",
        "plot_id": "PLOT-103-A",
        "date": "2026-09-02",
        "stage": "ระยะตั้งท้องและออกรวง",
        "title": "ตรวจคัดพันธุ์ปนแปลงขยายพันธุ์ กข6 รอบที่ 2",
        "note": "เก็บตัวอย่างรวงข้าวตรวจสอบความสม่ำเสมอร่วมกับคณะกรรมการตรวจแปลง",
        "done": True,
        "is_public": True,
        "photo_url": "",
        "by": "นายวัชรา เดชอุปการ",
        "likes": 7,
        "liked_by": ["M-101", "M-104"],
    },
    {
        "id": "LOG-2026-10",
        "plot_id": "PLOT-103-A",
        "date": "2026-10-14",
        "stage": "ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์",
        "title": "เตรียมความพร้อมลานตากและกระสอบบรรจุเมล็ดพันธุ์",
        "note": "ทำความสะอาดเครื่องสีฝัดและรถเก็บเกี่ยวเพื่อป้องกันเมล็ดพันธุ์ปนเปื้อน",
        "done": False,
        "is_public": True,
        "photo_url": "",
        "by": "นายวัชรา เดชอุปการ",
        "likes": 3,
        "liked_by": [],
    },
    {
        "id": "LOG-2026-11",
        "plot_id": "PLOT-104-A",
        "date": "2026-09-18",
        "stage": "ระยะตั้งท้องและออกรวง",
        "title": "ฉีดพ่นสารชีวภัณฑ์บิวเวอเรียและน้ำส้มควันไม้อินทรีย์",
        "note": "ปฏิบัติตามมาตรฐานเกษตรอินทรีย์แบบมีส่วนร่วม (PGS) ของกลุ่ม",
        "done": True,
        "is_public": True,
        "photo_url": "",
        "by": "นายสมศักดิ์ รักนา",
        "likes": 5,
        "liked_by": ["M-102"],
    },
    {
        "id": "LOG-2026-12",
        "plot_id": "PLOT-104-A",
        "date": "2026-10-22",
        "stage": "ระยะเก็บเกี่ยวและคัดเมล็ดพันธุ์",
        "title": "สุ่มตรวจความชื้นและคุณภาพเมล็ดข้าวไรซ์เบอร์รี่ก่อนเก็บเกี่ยว",
        "note": "เป้าหมายความชื้นหลังตากลดความชื้นไม่เกินร้อยละ 14",
        "done": False,
        "is_public": True,
        "photo_url": "",
        "by": "นายสมศักดิ์ รักนา",
        "likes": 1,
        "liked_by": [],
    },
    {
        "id": "LOG-2026-13",
        "plot_id": "PLOT-105-A",
        "date": "2026-07-20",
        "stage": "ระยะเตรียมดินและเพาะกล้า",
        "title": "บันทึกการแช่เมล็ดพันธุ์หลักและการควบคุมแปลงกล้า",
        "note": "แปลงนาดอนชัยตั้งค่าการเข้าถึงแบบส่วนตัวเฉพาะเจ้าของแปลงและแอดมิน",
        "done": True,
        "is_public": True,
        "photo_url": "",
        "by": "นายประเสริฐ พะเยา",
        "likes": 2,
        "liked_by": ["M-105"],
    },
    {
        "id": "LOG-2026-14",
        "plot_id": "PLOT-105-A",
        "date": "2026-09-20",
        "stage": "ระยะตั้งท้องและออกรวง",
        "title": "บันทึกการตรวจวัดคุณภาพเมล็ดพันธุ์หลักประจำแปลงนาดอนชัย",
        "note": "รอประเมินผลผลิตต่อไร่หลังระยะสุกแก่",
        "done": False,
        "is_public": True,
        "photo_url": "",
        "by": "นายประเสริฐ พะเยา",
        "likes": 0,
        "liked_by": [],
    },
]

SEED_ISSUE_REPORTS: List[Dict[str, Any]] = [
    {
        "id": "ISS-2026-00",
        "plot_id": "PLOT-102-A",
        "plot_name": "แปลงนาหนองบัวหลวง (แปลงสาธิตลดต้นทุน)",
        "plot_rai_info": "6 ไร่ 0 งาน 0 ตร.ว.",
        "plot_coords": "18.22885, 100.24226",
        "photo_url": "",
        "target_audience": "GROUP_ORG",
        "target_label": "แจ้งกลุ่มผู้ผลิตเมล็ดพันธุ์ / คณะกรรมการตรวจแปลง",
        "issue_type": "ขอรับต้นกล้า / เมล็ดพันธุ์สนับสนุน",
        "severity": "ปานกลาง (ต้องรีบดูแล / ปรับปรุงข้อมูล)",
        "detail": "ขอรับต้นกล้าข้าว กข43 จำนวน 20 ถาด เพื่อซ่อมแซมพื้นที่นาบริเวณหัวแปลงที่ได้รับผลกระทบจากหอยเชอรี่",
        "solution": "รอสมาชิกกลุ่มตรวจสอบเบื้องต้นก่อนส่งต่อให้ประธานและรองประธานพิจารณาอนุมัติ",
        "owner_name": "นางสาวดวงใจ ทุ่งล้อม",
        "owner_member_id": "M-102",
        "date": "2026-10-28",
        "status": "รอดำเนินการ",
        "workflow_stage": "SUBMITTED",
        "escalation_mode": "MANUAL",
        "member_reviewed": False,
        "member_reviewed_by": None,
        "member_reviewed_at": None,
        "member_review_note": "",
        "escalated_to_president": False,
        "escalated_by": None,
        "escalated_at": None,
        "manual_forward_confirmed": False,
        "updated_by": None,
        "updated_at": None,
        "likes": 2,
        "liked_by": ["M-101"],
    },
    {
        "id": "ISS-2026-01",
        "plot_id": "PLOT-101-A",
        "plot_name": "แปลงนาทุ่งล้อมเหนือ (ริมคลองชลประทาน)",
        "plot_rai_info": "12 ไร่ 3 งาน 0 ตร.ว.",
        "plot_coords": "18.22656, 100.23846",
        "photo_url": "",
        "target_audience": "GROUP_ORG",
        "target_label": "แจ้งกลุ่มผู้ผลิตเมล็ดพันธุ์ / คณะกรรมการตรวจแปลง",
        "issue_type": "โรคและแมลงศัตรูข้าว (เพลี้ยกระโดดสีน้ำตาล)",
        "severity": "ปานกลาง (เฝ้าระวังระดับกลุ่ม)",
        "detail": "พบการระบาดของเพลี้ยกระโดดสีน้ำตาลบริเวณขอบแปลงทิศตะวันออกติดคลองส่งน้ำ ประมาณ 5-8 ตัวต่อกอ",
        "solution": "เปิดทางระบายน้ำให้ดินเปียกสลับแห้ง และประสานคณะกรรมการกลุ่มใช้เชื้อราบิวเวอเรียฉีดพ่นพร้อมกัน",
        "owner_name": "นายอานุก",
        "owner_member_id": "M-101",
        "date": "2026-09-12",
        "status": "กำลังตรวจสอบ",
        "workflow_stage": "ESCALATED_TO_EXECUTIVES",
        "escalation_mode": "AUTO",
        "member_reviewed": True,
        "member_reviewed_by": "นายสมศักดิ์ รักนา",
        "member_reviewed_at": "2026-09-12",
        "member_review_note": "ตรวจสอบพื้นที่พบเพลี้ยกระโดดสีน้ำตาลจริง ส่งต่ออัตโนมัติถึงประธานและรองประธาน",
        "escalated_to_president": True,
        "escalated_by": "นายสมศักดิ์ รักนา",
        "escalated_at": "2026-09-12",
        "manual_forward_confirmed": True,
        "updated_by": "นายสมศักดิ์ รักนา",
        "updated_at": "2026-09-12",
        "likes": 6,
        "liked_by": ["M-102", "M-103"],
    },
    {
        "id": "ISS-2026-02",
        "plot_id": "PLOT-101-B",
        "plot_name": "แปลงนาทุ่งล้อมใต้ (โซนดอนกลางทุ่ง)",
        "plot_rai_info": "8 ไร่ 2 งาน 0 ตร.ว.",
        "plot_coords": "18.22316, 100.24026",
        "photo_url": "",
        "target_audience": "SYSTEM_ADMIN",
        "target_label": "แจ้งแอดมินผู้ดูแลระบบสารสนเทศ / ข้อเสนอแนะการพัฒนาระบบ",
        "issue_type": "ข้อเสนอแนะระบบแผนที่และข้อมูลขนาดแปลงนา",
        "severity": "ข้อเสนอแนะเพื่อพัฒนา",
        "detail": "ต้องการให้ระบบล็อกกรอบหมุดแปลงนาไว้คงเดิมเมื่อเกษตรกรพิมพ์แก้ไขตัวเลขไร่-งานตามเอกสารโฉนดที่ดินจริง",
        "solution": "แอดมินปรับปรุงระบบแยกการคำนวณตัวเลขไร่-งาน-ตารางวา ออกจากพิกัดกรอบหมุดแผนที่เรียบร้อยแล้ว",
        "owner_name": "นายอานุก",
        "owner_member_id": "M-101",
        "date": "2026-09-19",
        "status": "แก้ไขแล้ว",
        "workflow_stage": "RESOLVED",
        "escalation_mode": "MANUAL",
        "member_reviewed": True,
        "member_reviewed_by": "นายสมศักดิ์ รักนา",
        "member_reviewed_at": "2026-09-19",
        "member_review_note": "ผ่านการตรวจสอบข้อเสนอแนะจากสมาชิกกลุ่มแล้ว",
        "escalated_to_president": True,
        "escalated_by": "นายสมศักดิ์ รักนา",
        "escalated_at": "2026-09-19",
        "manual_forward_confirmed": True,
        "updated_by": "แอดมินส่วนกลาง",
        "updated_at": "2026-09-20",
        "likes": 9,
        "liked_by": ["M-101", "M-102"],
    },
]

SEED_SERVICE_PINS: List[Dict[str, Any]] = [
    {
        "id": "pin-mill-01",
        "category": "MILL",
        "category_label": "โรงสีข้าวแต่ละแห่ง",
        "name": "โรงสีข้าวสหกรณ์บ้านทุ่งล้อม ม.9",
        "owner_name": "คณะกรรมการกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9",
        "phone": "081-234-5601",
        "price_rate": "รับซื้อ 12,000 บาท / ตัน (กข43)",
        "description": "รับซื้อข้าวเปลือกและเมล็ดพันธุ์จากสมาชิกกลุ่ม ม.9 ราคายุติธรรม ชั่งตวงมาตรฐาน พร้อมลานตากและบริการคัดแยกพันธุ์",
        "lat": 18.2296,
        "lng": 100.2416,
        "photo_url": "",
        "approval_status": "APPROVED",
        "created_by": "นายสมศักดิ์ รักนา",
        "created_by_member_id": "M-104",
        "approved_by": "นายอานุก",
        "approved_at": "2026-10-15",
        "created_at": "2026-10-15",
    },
    {
        "id": "pin-tractor-01",
        "category": "TRACTOR",
        "category_label": "รถไถรับจ้าง",
        "name": "รถไถคูโบต้า 50 แรงม้า (พี่หนาน ม.9)",
        "owner_name": "นายสมชาย ใจดี",
        "phone": "089-554-1122",
        "price_rate": "500 บาท / ชั่วโมง",
        "description": "บริการไถดะ ไถแปร ตีเทือก และปรับระดับหน้าดินในพื้นที่ใกล้เคียงบ้านทุ่งล้อม ม.9",
        "lat": 18.2285,
        "lng": 100.2429,
        "photo_url": "",
        "approval_status": "APPROVED",
        "created_by": "แอดมินส่วนกลาง",
        "created_by_member_id": "M-000",
        "approved_by": "แอดมินส่วนกลาง",
        "approved_at": "2026-10-18",
        "created_at": "2026-10-18",
    },
    {
        "id": "pin-suction-01",
        "category": "SUCTION",
        "category_label": "รถดูดข้าวเปลือก",
        "name": "รถดูดข้าวและเป่าทำความสะอาด (ลุงคำ ม.9)",
        "owner_name": "นายคำมูล รักษ์นา",
        "phone": "086-771-3344",
        "price_rate": "600 บาท / ชั่วโมง",
        "description": "บริการดูดข้าวเปลือกขึ้นรถบรรทุกหรือขึ้นยุ้งฉางในพื้นที่ใกล้เคียง รวดเร็ว สะอาด ลดเมล็ดข้าวแตกหัก",
        "lat": 18.2277,
        "lng": 100.2442,
        "photo_url": "",
        "approval_status": "APPROVED",
        "created_by": "นายสมศักดิ์ รักนา",
        "created_by_member_id": "M-104",
        "approved_by": "นายวัชรา เดชอุปการ",
        "approved_at": "2026-10-20",
        "created_at": "2026-10-20",
    },
    {
        "id": "pin-other-01",
        "category": "OTHER",
        "category_label": "บริการชุมชนอื่นๆ",
        "name": "ศูนย์คัดแยกและอบลดความชื้นเมล็ดพันธุ์ชุมชน ม.9",
        "owner_name": "นางสาวดวงใจ ทุ่งล้อม",
        "phone": "084-321-8899",
        "price_rate": "350 บาท / ตัน",
        "description": "จุดบริการเครื่องคัดแยกเมล็ดพันธุ์และเครื่องวัดความชื้นมาตรฐานชุมชนบ้านทุ่งล้อม ม.9",
        "lat": 18.2261,
        "lng": 100.2433,
        "photo_url": "",
        "approval_status": "PENDING",
        "created_by": "นางสาวดวงใจ ทุ่งล้อม",
        "created_by_member_id": "M-102",
        "approved_by": None,
        "approved_at": None,
        "created_at": "2026-10-24",
    },
]

SEED_RICE_VARIETIES: List[Dict[str, Any]] = [
    {
        "code": "RD43",
        "name_th": "ข้าว กข43",
        "description": "ข้าวเจ้าไม่ไวต่อช่วงแสง ดัชนีน้ำตาลปานกลางค่อนข้างต่ำ อายุเก็บเกี่ยวสั้น",
        "harvest_days": 100,
        "is_default": True,
        "created_by": "ระบบมาตรฐานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9",
        "created_at": "2026-01-01",
    },
    {
        "code": "KDML105",
        "name_th": "ข้าวขาวดอกมะลิ 105",
        "description": "ข้าวหอมมะลิคุณภาพสูง เมล็ดเรียวยาว หอมนุ่ม เป็นพันธุ์หลักของกลุ่ม",
        "harvest_days": 120,
        "is_default": True,
        "created_by": "ระบบมาตรฐานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9",
        "created_at": "2026-01-01",
    },
    {
        "code": "RD6",
        "name_th": "ข้าวเหนียว กข6",
        "description": "ข้าวเหนียวไวต่อช่วงแสง กลิ่นหอม นุ่ม เหมาะสำหรับพื้นที่เพาะปลูกภาคเหนือ",
        "harvest_days": 130,
        "is_default": True,
        "created_by": "ระบบมาตรฐานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9",
        "created_at": "2026-01-01",
    },
    {
        "code": "RD79",
        "name_th": "ข้าว กข79",
        "description": "ข้าวเจ้าพื้นนุ่มไม่ไวต่อช่วงแสง ผลผลิตสูง ต้านทานโรคไหม้และเพลี้ยกระโดดสีน้ำตาล",
        "harvest_days": 115,
        "is_default": True,
        "created_by": "ระบบมาตรฐานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9",
        "created_at": "2026-01-01",
    },
    {
        "code": "RICEBERRY",
        "name_th": "ข้าวไรซ์เบอร์รี่",
        "description": "ข้าวเจ้าสีม่วงเข้มอุดมสารต้านอนุมูลอิสระ เหมาะสำหรับการผลิตเกษตรอินทรีย์ PGS",
        "harvest_days": 125,
        "is_default": True,
        "created_by": "ระบบมาตรฐานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9",
        "created_at": "2026-01-01",
    },
]

SEED_RICE_VARIETY_REQUESTS: List[Dict[str, Any]] = [
    {
        "id": "RVR-2026-01",
        "code": "RD85",
        "name_th": "ข้าว กข85 (พื้นแข็งผลผลิตสูง)",
        "description": "พันธุ์ข้าวเจ้าไม่ไวต่อช่วงแสง ต้านทานเพลี้ยกระโดดสีน้ำตาลและโรคไหม้ เหมาะสำหรับปลูกขยายพันธุ์รอบนาปรัง",
        "harvest_days": 120,
        "requested_by": "นายสมศักดิ์ รักนา",
        "requested_by_member_id": "M-104",
        "requested_by_role": "MEMBER",
        "requested_at": "2026-10-25",
        "president_approved": True,
        "president_approved_by": "นายอานุก",
        "president_approved_at": "2026-10-26",
        "vice_president_approved": False,
        "vice_president_approved_by": None,
        "vice_president_approved_at": None,
        "admin_published": False,
        "published_by": None,
        "published_at": None,
        "status": "PENDING_APPROVAL",
        "rejection_reason": None,
    }
]


# =============================================================================
# Row Mappers
# =============================================================================

def _row_to_plot(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "member_id": row["member_id"],
        "user_id": row["user_id"],
        "owner_name": row["owner_name"],
        "owner_role": row["owner_role"],
        "name": row["name"],
        "rice_variety": row["rice_variety"],
        "color": row["color"],
        "stroke_color": row["stroke_color"],
        "fill_opacity": float(row["fill_opacity"]),
        "start_date": row["start_date"],
        "rai": int(row["rai"]),
        "ngan": int(row["ngan"]),
        "wah": int(row["wah"]),
        "decimal_rai": float(row["decimal_rai"]),
        "area_sqm": float(row["area_sqm"]),
        "points": json.loads(row["points_json"] or "[]"),
        "lock_frame_on_manual_size": bool(row["lock_frame_on_manual_size"]),
        "manual_size_note": row["manual_size_note"] or "",
        "history_visibility": normalize_visibility_mode_str(row["history_visibility"]),
        "shared_with": normalize_shared_with(row["shared_with_json"]) if "shared_with_json" in row.keys() else [],
        "profile_photo": row["profile_photo"] or "",
        "archived": bool(row["archived"]) if "archived" in row.keys() else False,
        "live_status": row["live_status"] if "live_status" in row.keys() and row["live_status"] else "IDLE",
        "live_status_note": row["live_status_note"] if "live_status_note" in row.keys() and row["live_status_note"] else "",
        "live_status_updated_at": row["live_status_updated_at"] if "live_status_updated_at" in row.keys() else None,
        "live_steps": json.loads(row["live_steps_json"] or "[]") if "live_steps_json" in row.keys() else [],
    }


def _row_to_log(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "plot_id": row["plot_id"],
        "date": row["date"],
        "stage": row["stage"],
        "title": row["title"],
        "note": row["note"] or "",
        "done": bool(row["done"]),
        "is_public": bool(row["is_public"]),
        "photo_url": row["photo_url"] or "",
        "by": row["by"],
        "likes": int(row["likes"]),
        "liked_by": json.loads(row["liked_by_json"] or "[]"),
        "replies": json.loads(row["replies_json"] or "[]") if "replies_json" in row.keys() else [],
    }


def _row_to_issue(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "plot_id": row["plot_id"],
        "plot_name": row["plot_name"],
        "plot_rai_info": row["plot_rai_info"] or "",
        "plot_coords": row["plot_coords"] or "",
        "photo_url": row["photo_url"] or "",
        "target_audience": row["target_audience"],
        "target_label": row["target_label"],
        "issue_type": row["issue_type"],
        "severity": row["severity"],
        "detail": row["detail"],
        "solution": row["solution"] or "",
        "owner_name": row["owner_name"],
        "owner_member_id": row["owner_member_id"] or "",
        "date": row["date"],
        "status": row["status"],
        "workflow_stage": row["workflow_stage"],
        "escalation_mode": row["escalation_mode"],
        "member_reviewed": bool(row["member_reviewed"]),
        "member_reviewed_by": row["member_reviewed_by"],
        "member_reviewed_at": row["member_reviewed_at"],
        "member_review_note": row["member_review_note"] or "",
        "escalated_to_president": bool(row["escalated_to_president"]),
        "escalated_by": row["escalated_by"],
        "escalated_at": row["escalated_at"],
        "manual_forward_confirmed": bool(row["manual_forward_confirmed"]),
        "updated_by": row["updated_by"],
        "updated_at": row["updated_at"],
        "likes": int(row["likes"]),
        "liked_by": json.loads(row["liked_by_json"] or "[]"),
        "replies": json.loads(row["replies_json"] or "[]") if "replies_json" in row.keys() else [],
        "custom_steps": json.loads(row["custom_steps_json"] or "[]") if "custom_steps_json" in row.keys() else [],
    }


def _row_to_pin(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "category": row["category"],
        "category_label": row["category_label"],
        "name": row["name"],
        "owner_name": row["owner_name"],
        "phone": row["phone"] or "",
        "price_rate": row["price_rate"],
        "description": row["description"],
        "lat": float(row["lat"]),
        "lng": float(row["lng"]),
        "photo_url": row["photo_url"] or "",
        "approval_status": row["approval_status"],
        "created_by": row["created_by"],
        "created_by_member_id": row["created_by_member_id"] or "",
        "approved_by": row["approved_by"],
        "approved_at": row["approved_at"],
        "created_at": row["created_at"],
    }


def _row_to_rice_variety(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "code": row["code"],
        "name_th": row["name_th"],
        "description": row["description"] or "",
        "harvest_days": row["harvest_days"],
        "is_default": bool(row["is_default"]),
        "created_by": row["created_by"],
        "created_at": row["created_at"],
    }


def _row_to_rice_variety_request(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "code": row["code"],
        "name_th": row["name_th"],
        "description": row["description"] or "",
        "harvest_days": row["harvest_days"],
        "requested_by": row["requested_by"],
        "requested_by_member_id": row["requested_by_member_id"] or "",
        "requested_by_role": row["requested_by_role"],
        "requested_at": row["requested_at"],
        "president_approved": bool(row["president_approved"]),
        "president_approved_by": row["president_approved_by"],
        "president_approved_at": row["president_approved_at"],
        "vice_president_approved": bool(row["vice_president_approved"]),
        "vice_president_approved_by": row["vice_president_approved_by"],
        "vice_president_approved_at": row["vice_president_approved_at"],
        "admin_published": bool(row["admin_published"]),
        "published_by": row["published_by"],
        "published_at": row["published_at"],
        "status": row["status"],
        "rejection_reason": row["rejection_reason"],
    }


# =============================================================================
# Schema Initialization & Idempotent Seeding
# =============================================================================

def init_db(db_path: Optional[Path] = None) -> Path:
    target = resolve_db_path(db_path)
    with get_conn(target, _skip_cloud_sync=True) as conn:
        conn.execute("PRAGMA journal_mode = WAL;")
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS plots (
                id TEXT PRIMARY KEY,
                member_id TEXT NOT NULL,
                user_id TEXT NOT NULL DEFAULT '',
                owner_name TEXT NOT NULL,
                owner_role TEXT NOT NULL DEFAULT 'สมาชิกกลุ่ม',
                name TEXT NOT NULL,
                rice_variety TEXT NOT NULL DEFAULT 'RD43',
                color TEXT NOT NULL DEFAULT '#059669',
                stroke_color TEXT NOT NULL DEFAULT '',
                fill_opacity REAL NOT NULL DEFAULT 0.25,
                start_date TEXT NOT NULL DEFAULT '',
                rai INTEGER NOT NULL DEFAULT 0,
                ngan INTEGER NOT NULL DEFAULT 0,
                wah INTEGER NOT NULL DEFAULT 0,
                decimal_rai REAL NOT NULL DEFAULT 0.0,
                area_sqm REAL NOT NULL DEFAULT 0.0,
                points_json TEXT NOT NULL,
                lock_frame_on_manual_size INTEGER NOT NULL DEFAULT 0,
                manual_size_note TEXT NOT NULL DEFAULT '',
                history_visibility TEXT NOT NULL DEFAULT 'PUBLIC',
                shared_with_json TEXT NOT NULL DEFAULT '[]',
                profile_photo TEXT NOT NULL DEFAULT '',
                archived INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS activity_logs (
                id TEXT PRIMARY KEY,
                plot_id TEXT NOT NULL REFERENCES plots(id) ON DELETE CASCADE,
                date TEXT NOT NULL,
                stage TEXT NOT NULL,
                title TEXT NOT NULL,
                note TEXT NOT NULL DEFAULT '',
                done INTEGER NOT NULL DEFAULT 1,
                is_public INTEGER NOT NULL DEFAULT 1,
                photo_url TEXT NOT NULL DEFAULT '',
                by TEXT NOT NULL,
                likes INTEGER NOT NULL DEFAULT 0,
                liked_by_json TEXT NOT NULL DEFAULT '[]',
                replies_json TEXT NOT NULL DEFAULT '[]'
            );

            CREATE TABLE IF NOT EXISTS issue_reports (
                id TEXT PRIMARY KEY,
                plot_id TEXT NOT NULL,
                plot_name TEXT NOT NULL,
                plot_rai_info TEXT NOT NULL DEFAULT '',
                plot_coords TEXT NOT NULL DEFAULT '',
                photo_url TEXT NOT NULL DEFAULT '',
                target_audience TEXT NOT NULL DEFAULT 'GROUP_ORG',
                target_label TEXT NOT NULL,
                issue_type TEXT NOT NULL,
                severity TEXT NOT NULL DEFAULT 'ปานกลาง',
                detail TEXT NOT NULL,
                solution TEXT NOT NULL DEFAULT '',
                owner_name TEXT NOT NULL,
                owner_member_id TEXT NOT NULL DEFAULT '',
                date TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'รอดำเนินการ',
                workflow_stage TEXT NOT NULL DEFAULT 'SUBMITTED',
                escalation_mode TEXT NOT NULL DEFAULT 'MANUAL',
                member_reviewed INTEGER NOT NULL DEFAULT 0,
                member_reviewed_by TEXT DEFAULT NULL,
                member_reviewed_at TEXT DEFAULT NULL,
                member_review_note TEXT NOT NULL DEFAULT '',
                escalated_to_president INTEGER NOT NULL DEFAULT 0,
                escalated_by TEXT DEFAULT NULL,
                escalated_at TEXT DEFAULT NULL,
                manual_forward_confirmed INTEGER NOT NULL DEFAULT 0,
                updated_by TEXT DEFAULT NULL,
                updated_at TEXT DEFAULT NULL,
                likes INTEGER NOT NULL DEFAULT 0,
                liked_by_json TEXT NOT NULL DEFAULT '[]',
                replies_json TEXT NOT NULL DEFAULT '[]'
            );

            CREATE TABLE IF NOT EXISTS service_pins (
                id TEXT PRIMARY KEY,
                category TEXT NOT NULL,
                category_label TEXT NOT NULL,
                name TEXT NOT NULL,
                owner_name TEXT NOT NULL,
                phone TEXT NOT NULL DEFAULT '',
                price_rate TEXT NOT NULL,
                description TEXT NOT NULL,
                lat REAL NOT NULL,
                lng REAL NOT NULL,
                photo_url TEXT NOT NULL DEFAULT '',
                approval_status TEXT NOT NULL DEFAULT 'PENDING',
                created_by TEXT NOT NULL,
                created_by_member_id TEXT NOT NULL DEFAULT '',
                approved_by TEXT DEFAULT NULL,
                approved_at TEXT DEFAULT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS rice_varieties (
                code TEXT PRIMARY KEY,
                name_th TEXT NOT NULL UNIQUE,
                description TEXT NOT NULL DEFAULT '',
                harvest_days INTEGER DEFAULT NULL,
                is_default INTEGER NOT NULL DEFAULT 0,
                created_by TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS rice_variety_requests (
                id TEXT PRIMARY KEY,
                code TEXT NOT NULL,
                name_th TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                harvest_days INTEGER DEFAULT NULL,
                requested_by TEXT NOT NULL,
                requested_by_member_id TEXT NOT NULL DEFAULT '',
                requested_by_role TEXT NOT NULL,
                requested_at TEXT NOT NULL,
                president_approved INTEGER NOT NULL DEFAULT 0,
                president_approved_by TEXT DEFAULT NULL,
                president_approved_at TEXT DEFAULT NULL,
                vice_president_approved INTEGER NOT NULL DEFAULT 0,
                vice_president_approved_by TEXT DEFAULT NULL,
                vice_president_approved_at TEXT DEFAULT NULL,
                admin_published INTEGER NOT NULL DEFAULT 0,
                published_by TEXT DEFAULT NULL,
                published_at TEXT DEFAULT NULL,
                status TEXT NOT NULL DEFAULT 'PENDING_APPROVAL',
                rejection_reason TEXT DEFAULT NULL
            );

            CREATE TABLE IF NOT EXISTS user_accounts (
                user_id TEXT PRIMARY KEY,
                member_id TEXT NOT NULL,
                name TEXT NOT NULL,
                email TEXT NOT NULL DEFAULT '',
                phone TEXT NOT NULL DEFAULT '',
                phone_verified INTEGER NOT NULL DEFAULT 0,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'FARMER',
                role_label TEXT NOT NULL DEFAULT '',
                avatar_url TEXT NOT NULL DEFAULT '',
                pending_name TEXT NOT NULL DEFAULT '',
                pending_avatar_url TEXT NOT NULL DEFAULT '',
                profile_approval_status TEXT NOT NULL DEFAULT 'APPROVED',
                profile_approved_by TEXT NOT NULL DEFAULT '',
                otp_code TEXT NOT NULL DEFAULT '',
                otp_purpose TEXT NOT NULL DEFAULT '',
                auth_provider TEXT NOT NULL DEFAULT 'STANDARD',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS plot_edit_history (
                history_id TEXT PRIMARY KEY,
                plot_id TEXT NOT NULL,
                snapshot_json TEXT NOT NULL,
                edited_by TEXT NOT NULL,
                edited_by_role TEXT NOT NULL DEFAULT '',
                change_summary TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS activity_log_share_requests (
                id TEXT PRIMARY KEY,
                log_id TEXT NOT NULL REFERENCES activity_logs(id) ON DELETE CASCADE,
                sender_member_id TEXT NOT NULL,
                sender_name TEXT NOT NULL,
                recipient_member_id TEXT NOT NULL,
                recipient_name TEXT NOT NULL,
                share_mode TEXT NOT NULL DEFAULT 'VIEW_ONLY',
                copied_log_id TEXT DEFAULT NULL,
                status TEXT NOT NULL DEFAULT 'PENDING',
                created_at TEXT NOT NULL,
                responded_at TEXT DEFAULT NULL,
                UNIQUE(log_id, recipient_member_id)
            );

            CREATE INDEX IF NOT EXISTS idx_plots_member_id ON plots(member_id);
            CREATE INDEX IF NOT EXISTS idx_logs_plot_id ON activity_logs(plot_id);
            CREATE INDEX IF NOT EXISTS idx_issues_audience ON issue_reports(target_audience);
            CREATE INDEX IF NOT EXISTS idx_pins_status ON service_pins(approval_status);
            CREATE INDEX IF NOT EXISTS idx_rvr_status ON rice_variety_requests(status);
            CREATE INDEX IF NOT EXISTS idx_plot_edit_history_plot_id ON plot_edit_history(plot_id);
            CREATE INDEX IF NOT EXISTS idx_share_requests_recipient ON activity_log_share_requests(recipient_member_id, status);
            """
        )

        # Migrate existing SQLite DBs if replies_json column is missing
        cols = {
            r["name"]
            for r in conn.execute("PRAGMA table_info(issue_reports)").fetchall()
        }
        if "replies_json" not in cols:
            conn.execute(
                "ALTER TABLE issue_reports ADD COLUMN replies_json TEXT NOT NULL DEFAULT '[]'"
            )
        if "custom_steps_json" not in cols:
            conn.execute(
                "ALTER TABLE issue_reports ADD COLUMN custom_steps_json TEXT NOT NULL DEFAULT '[]'"
            )

        plot_cols = {r["name"] for r in conn.execute("PRAGMA table_info(plots)").fetchall()}
        if "archived" not in plot_cols:
            conn.execute("ALTER TABLE plots ADD COLUMN archived INTEGER NOT NULL DEFAULT 0")
        if "live_status" not in plot_cols:
            conn.execute("ALTER TABLE plots ADD COLUMN live_status TEXT NOT NULL DEFAULT 'IDLE'")
        if "live_status_note" not in plot_cols:
            conn.execute("ALTER TABLE plots ADD COLUMN live_status_note TEXT NOT NULL DEFAULT ''")
        if "live_status_updated_at" not in plot_cols:
            conn.execute("ALTER TABLE plots ADD COLUMN live_status_updated_at TEXT DEFAULT NULL")
        if "live_steps_json" not in plot_cols:
            conn.execute("ALTER TABLE plots ADD COLUMN live_steps_json TEXT NOT NULL DEFAULT '[]'")
        if "shared_with_json" not in plot_cols:
            conn.execute("ALTER TABLE plots ADD COLUMN shared_with_json TEXT NOT NULL DEFAULT '[]'")

        user_cols = {r["name"] for r in conn.execute("PRAGMA table_info(user_accounts)").fetchall()}
        if "account_status" not in user_cols:
            conn.execute("ALTER TABLE user_accounts ADD COLUMN account_status TEXT NOT NULL DEFAULT 'APPROVED'")
        if "account_approved_by" not in user_cols:
            conn.execute("ALTER TABLE user_accounts ADD COLUMN account_approved_by TEXT NOT NULL DEFAULT ''")
        if "account_approved_at" not in user_cols:
            conn.execute("ALTER TABLE user_accounts ADD COLUMN account_approved_at TEXT NOT NULL DEFAULT ''")
        if "account_rejection_reason" not in user_cols:
            conn.execute("ALTER TABLE user_accounts ADD COLUMN account_rejection_reason TEXT NOT NULL DEFAULT ''")
        if "is_suspended" not in user_cols:
            conn.execute("ALTER TABLE user_accounts ADD COLUMN is_suspended INTEGER NOT NULL DEFAULT 0")

        share_cols = {r["name"] for r in conn.execute("PRAGMA table_info(activity_log_share_requests)").fetchall()}
        if "share_mode" not in share_cols:
            conn.execute("ALTER TABLE activity_log_share_requests ADD COLUMN share_mode TEXT NOT NULL DEFAULT 'VIEW_ONLY'")
        if "copied_log_id" not in share_cols:
            conn.execute("ALTER TABLE activity_log_share_requests ADD COLUMN copied_log_id TEXT DEFAULT NULL")

        folder_cols = {r["name"] for r in conn.execute("PRAGMA table_info(note_folders)").fetchall()}
        if folder_cols and "shared_with_json" not in folder_cols:
            conn.execute("ALTER TABLE note_folders ADD COLUMN shared_with_json TEXT NOT NULL DEFAULT '[]'")

        qnote_cols = {r["name"] for r in conn.execute("PRAGMA table_info(quick_notes)").fetchall()}
        if qnote_cols and "shared_with_json" not in qnote_cols:
            conn.execute("ALTER TABLE quick_notes ADD COLUMN shared_with_json TEXT NOT NULL DEFAULT '[]'")

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS folder_share_links (
                id TEXT PRIMARY KEY,
                token TEXT NOT NULL UNIQUE,
                source_type TEXT NOT NULL,
                source_id TEXT NOT NULL,
                source_name TEXT NOT NULL,
                share_mode TEXT NOT NULL DEFAULT 'VIEW_ONLY',
                owner_member_id TEXT NOT NULL,
                owner_name TEXT NOT NULL,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            )
            """
        )

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS system_audit_logs (
                id TEXT PRIMARY KEY,
                actor_name TEXT NOT NULL,
                actor_role TEXT NOT NULL,
                action TEXT NOT NULL,
                target_type TEXT NOT NULL,
                target_id TEXT NOT NULL DEFAULT '',
                detail TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS log_subnotes (
                id TEXT PRIMARY KEY,
                log_id TEXT NOT NULL,
                author_id TEXT NOT NULL,
                author_name TEXT NOT NULL,
                content TEXT NOT NULL,
                visibility_mode TEXT NOT NULL DEFAULT 'GROUP_ONLY',
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS scheduled_alerts (
                id TEXT PRIMARY KEY,
                owner_member_id TEXT NOT NULL,
                owner_name TEXT NOT NULL,
                mode TEXT NOT NULL DEFAULT 'ONCE',
                time TEXT NOT NULL DEFAULT '08:00',
                window_start TEXT NOT NULL DEFAULT '08:00',
                window_end TEXT NOT NULL DEFAULT '17:00',
                interval_mins INTEGER NOT NULL DEFAULT 30,
                subject TEXT NOT NULL,
                body TEXT NOT NULL DEFAULT '',
                with_email INTEGER NOT NULL DEFAULT 0,
                email_to TEXT NOT NULL DEFAULT '',
                webhook_url TEXT NOT NULL DEFAULT '',
                date_mode TEXT NOT NULL DEFAULT 'EVERY_DAY',
                date TEXT DEFAULT NULL,
                date_start TEXT DEFAULT NULL,
                date_end TEXT DEFAULT NULL,
                enabled INTEGER NOT NULL DEFAULT 1,
                last_fired_slot TEXT DEFAULT NULL,
                source_kind TEXT NOT NULL DEFAULT 'CUSTOM',
                source_id TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            )
            """
        )

        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS rice_market_state (
                id TEXT PRIMARY KEY,
                mode TEXT NOT NULL DEFAULT 'AUTO',
                source_label TEXT NOT NULL DEFAULT '',
                updated_by TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL,
                items_json TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS note_folders (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                owner_member_id TEXT NOT NULL,
                owner_name TEXT NOT NULL,
                visibility_mode TEXT NOT NULL DEFAULT 'PRIVATE',
                shared_with_json TEXT NOT NULL DEFAULT '[]',
                color TEXT NOT NULL DEFAULT '#1b5e20',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS quick_notes (
                id TEXT PRIMARY KEY,
                folder_id TEXT NOT NULL DEFAULT '',
                title TEXT NOT NULL,
                note TEXT NOT NULL DEFAULT '',
                stage TEXT NOT NULL DEFAULT 'บันทึกทั่วไป',
                date TEXT NOT NULL,
                visibility_mode TEXT NOT NULL DEFAULT 'PRIVATE',
                shared_with_json TEXT NOT NULL DEFAULT '[]',
                is_done INTEGER NOT NULL DEFAULT 0,
                owner_member_id TEXT NOT NULL,
                owner_name TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS plot_size_requests (
                id TEXT PRIMARY KEY,
                plot_id TEXT NOT NULL REFERENCES plots(id) ON DELETE CASCADE,
                plot_name TEXT NOT NULL,
                requested_by TEXT NOT NULL,
                requested_by_member_id TEXT NOT NULL,
                points_json TEXT NOT NULL DEFAULT '[]',
                rai INTEGER NOT NULL,
                ngan INTEGER NOT NULL,
                wah INTEGER NOT NULL,
                decimal_rai REAL NOT NULL,
                area_sqm REAL NOT NULL,
                lock_frame_on_manual_size INTEGER NOT NULL DEFAULT 0,
                manual_size_note TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'PENDING',
                reviewed_by TEXT DEFAULT NULL,
                reviewed_at TEXT DEFAULT NULL,
                rejection_reason TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS log_subnotes (
                id TEXT PRIMARY KEY,
                log_id TEXT NOT NULL,
                author_id TEXT NOT NULL,
                author_name TEXT NOT NULL,
                content TEXT NOT NULL,
                visibility_mode TEXT NOT NULL DEFAULT 'GROUP_ONLY',
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS scheduled_alerts (
                id TEXT PRIMARY KEY,
                owner_member_id TEXT NOT NULL,
                owner_name TEXT NOT NULL,
                mode TEXT NOT NULL DEFAULT 'ONCE',
                time TEXT NOT NULL DEFAULT '08:00',
                window_start TEXT NOT NULL DEFAULT '08:00',
                window_end TEXT NOT NULL DEFAULT '17:00',
                interval_mins INTEGER NOT NULL DEFAULT 30,
                subject TEXT NOT NULL,
                body TEXT NOT NULL DEFAULT '',
                with_email INTEGER NOT NULL DEFAULT 0,
                email_to TEXT NOT NULL DEFAULT '',
                webhook_url TEXT NOT NULL DEFAULT '',
                date_mode TEXT NOT NULL DEFAULT 'EVERY_DAY',
                date TEXT DEFAULT NULL,
                date_start TEXT DEFAULT NULL,
                date_end TEXT DEFAULT NULL,
                enabled INTEGER NOT NULL DEFAULT 1,
                last_fired_slot TEXT DEFAULT NULL,
                source_kind TEXT NOT NULL DEFAULT 'CUSTOM',
                source_id TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS notifications (
                id TEXT PRIMARY KEY,
                recipient_member_id TEXT NOT NULL,
                recipient_role_tier TEXT NOT NULL DEFAULT 'MEMBER_UP',
                visibility_mode TEXT NOT NULL DEFAULT 'GROUP_ONLY',
                bucket TEXT NOT NULL DEFAULT 'IN_PROGRESS',
                event_type TEXT NOT NULL,
                actor_member_id TEXT NOT NULL DEFAULT '',
                actor_name TEXT NOT NULL DEFAULT '',
                title TEXT NOT NULL,
                body TEXT NOT NULL DEFAULT '',
                target_type TEXT NOT NULL DEFAULT '',
                target_id TEXT NOT NULL DEFAULT '',
                target_label TEXT NOT NULL DEFAULT '',
                link_path TEXT NOT NULL DEFAULT '/',
                is_read INTEGER NOT NULL DEFAULT 0,
                read_at TEXT DEFAULT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS note_replies (
                id TEXT PRIMARY KEY,
                note_id TEXT NOT NULL,
                author_member_id TEXT NOT NULL,
                author_name TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )

        # Indexes to speed up common page-load queries without changing behavior
        conn.execute("CREATE INDEX IF NOT EXISTS idx_activity_logs_plot_id ON activity_logs(plot_id)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_quick_notes_folder_id ON quick_notes(folder_id)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_folder_share_links_token ON folder_share_links(token)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON notifications(recipient_member_id)")

        if conn.execute("SELECT COUNT(*) FROM plots").fetchone()[0] == 0:
            for item in SEED_PLOTS:
                _insert_plot_with_conn(conn, item)

        if conn.execute("SELECT COUNT(*) FROM activity_logs").fetchone()[0] == 0:
            for item in SEED_ACTIVITY_LOGS:
                _insert_activity_log_with_conn(conn, item)

        if conn.execute("SELECT COUNT(*) FROM issue_reports").fetchone()[0] == 0:
            for item in SEED_ISSUE_REPORTS:
                _insert_issue_report_with_conn(conn, item)

        if conn.execute("SELECT COUNT(*) FROM service_pins").fetchone()[0] == 0:
            for item in SEED_SERVICE_PINS:
                _insert_service_pin_with_conn(conn, item)

        if conn.execute("SELECT COUNT(*) FROM rice_varieties").fetchone()[0] == 0:
            for item in SEED_RICE_VARIETIES:
                _insert_rice_variety_with_conn(conn, item)

        if conn.execute("SELECT COUNT(*) FROM rice_variety_requests").fetchone()[0] == 0:
            for item in SEED_RICE_VARIETY_REQUESTS:
                _insert_rice_variety_request_with_conn(conn, item)

        if conn.execute("SELECT COUNT(*) FROM user_accounts").fetchone()[0] == 0:
            for item in SEED_USER_ACCOUNTS:
                _insert_user_account_with_conn(conn, item)

        if db_path is None and not os.environ.get("THUNGLOM_DB_PATH", "").strip():
            supabase_bridge.pull_supabase_to_sqlite(conn)

    return target


# =============================================================================
# Internal & Public CRUD Helpers
# =============================================================================

def _insert_plot_with_conn(conn: sqlite3.Connection, data: Dict[str, Any]) -> Dict[str, Any]:
    record = {
        "id": data["id"],
        "member_id": data["member_id"],
        "user_id": data.get("user_id", "") or "",
        "owner_name": data["owner_name"],
        "owner_role": data.get("owner_role", "สมาชิกกลุ่ม") or "สมาชิกกลุ่ม",
        "name": data["name"],
        "rice_variety": data.get("rice_variety", "RD43") or "RD43",
        "color": data.get("color", "#059669") or "#059669",
        "stroke_color": data.get("stroke_color", "") or "",
        "fill_opacity": float(data.get("fill_opacity", 0.25) or 0.25),
        "start_date": data.get("start_date", "") or "",
        "rai": int(data.get("rai", 0)),
        "ngan": int(data.get("ngan", 0)),
        "wah": int(data.get("wah", 0)),
        "decimal_rai": float(data.get("decimal_rai", 0.0)),
        "area_sqm": float(data.get("area_sqm", 0.0)),
        "points": data.get("points", []),
        "lock_frame_on_manual_size": bool(data.get("lock_frame_on_manual_size", False)),
        "manual_size_note": data.get("manual_size_note", "") or "",
        "history_visibility": normalize_visibility_mode_str(data.get("history_visibility")),
        "shared_with": normalize_shared_with(data.get("shared_with")),
        "profile_photo": data.get("profile_photo", "") or "",
        "archived": bool(data.get("archived", False)),
    }
    conn.execute(
        """
        INSERT INTO plots (
            id, member_id, user_id, owner_name, owner_role, name, rice_variety,
            color, stroke_color, fill_opacity, start_date, rai, ngan, wah,
            decimal_rai, area_sqm, points_json, lock_frame_on_manual_size,
            manual_size_note, history_visibility, shared_with_json, profile_photo, archived
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            record["id"],
            record["member_id"],
            record["user_id"],
            record["owner_name"],
            record["owner_role"],
            record["name"],
            record["rice_variety"],
            record["color"],
            record["stroke_color"],
            record["fill_opacity"],
            record["start_date"],
            record["rai"],
            record["ngan"],
            record["wah"],
            record["decimal_rai"],
            record["area_sqm"],
            json.dumps(record["points"], ensure_ascii=False),
            1 if record["lock_frame_on_manual_size"] else 0,
            record["manual_size_note"],
            record["history_visibility"],
            json.dumps(record["shared_with"], ensure_ascii=False),
            record["profile_photo"],
            1 if record["archived"] else 0,
        ),
    )
    return record


def _insert_activity_log_with_conn(conn: sqlite3.Connection, data: Dict[str, Any]) -> Dict[str, Any]:
    record = {
        "id": data["id"],
        "plot_id": data["plot_id"],
        "date": data["date"],
        "stage": data["stage"],
        "title": data["title"],
        "note": data.get("note", "") or "",
        "done": bool(data.get("done", True)),
        "is_public": bool(data.get("is_public", True)),
        "photo_url": data.get("photo_url", "") or "",
        "by": data["by"],
        "likes": int(data.get("likes", 0)),
        "liked_by": list(data.get("liked_by", [])),
    }
    conn.execute(
        """
        INSERT INTO activity_logs (
            id, plot_id, date, stage, title, note, done, is_public,
            photo_url, by, likes, liked_by_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            record["id"],
            record["plot_id"],
            record["date"],
            record["stage"],
            record["title"],
            record["note"],
            1 if record["done"] else 0,
            1 if record["is_public"] else 0,
            record["photo_url"],
            record["by"],
            record["likes"],
            json.dumps(record["liked_by"], ensure_ascii=False),
        ),
    )
    return record


def _insert_issue_report_with_conn(conn: sqlite3.Connection, data: Dict[str, Any]) -> Dict[str, Any]:
    raw_coords = data.get("plot_coords", "")
    if isinstance(raw_coords, (list, tuple)):
        plot_coords = ", ".join(str(x) for x in raw_coords)
    else:
        plot_coords = str(raw_coords or "")

    record = {
        "id": data["id"],
        "plot_id": data["plot_id"],
        "plot_name": data["plot_name"],
        "plot_rai_info": data.get("plot_rai_info", "") or "",
        "plot_coords": plot_coords,
        "photo_url": data.get("photo_url", "") or "",
        "target_audience": data.get("target_audience", "GROUP_ORG"),
        "target_label": data["target_label"],
        "issue_type": data["issue_type"],
        "severity": data.get("severity", "ปานกลาง") or "ปานกลาง",
        "detail": data["detail"],
        "solution": data.get("solution", "") or "",
        "owner_name": data["owner_name"],
        "owner_member_id": data.get("owner_member_id", "") or "",
        "date": data["date"],
        "status": data.get("status", "รอดำเนินการ"),
        "workflow_stage": data.get("workflow_stage", "SUBMITTED"),
        "escalation_mode": data.get("escalation_mode", "MANUAL"),
        "member_reviewed": bool(data.get("member_reviewed", False)),
        "member_reviewed_by": data.get("member_reviewed_by"),
        "member_reviewed_at": data.get("member_reviewed_at"),
        "member_review_note": data.get("member_review_note", "") or "",
        "escalated_to_president": bool(data.get("escalated_to_president", False)),
        "escalated_by": data.get("escalated_by"),
        "escalated_at": data.get("escalated_at"),
        "manual_forward_confirmed": bool(data.get("manual_forward_confirmed", False)),
        "updated_by": data.get("updated_by"),
        "updated_at": data.get("updated_at"),
        "likes": int(data.get("likes", 0)),
        "liked_by": list(data.get("liked_by", [])),
        "replies": list(data.get("replies", [])),
    }
    conn.execute(
        """
        INSERT INTO issue_reports (
            id, plot_id, plot_name, plot_rai_info, plot_coords, photo_url,
            target_audience, target_label, issue_type, severity, detail, solution,
            owner_name, owner_member_id, date, status, workflow_stage, escalation_mode,
            member_reviewed, member_reviewed_by, member_reviewed_at, member_review_note,
            escalated_to_president, escalated_by, escalated_at, manual_forward_confirmed,
            updated_by, updated_at, likes, liked_by_json, replies_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            record["id"],
            record["plot_id"],
            record["plot_name"],
            record["plot_rai_info"],
            record["plot_coords"],
            record["photo_url"],
            record["target_audience"],
            record["target_label"],
            record["issue_type"],
            record["severity"],
            record["detail"],
            record["solution"],
            record["owner_name"],
            record["owner_member_id"],
            record["date"],
            record["status"],
            record["workflow_stage"],
            record["escalation_mode"],
            1 if record["member_reviewed"] else 0,
            record["member_reviewed_by"],
            record["member_reviewed_at"],
            record["member_review_note"],
            1 if record["escalated_to_president"] else 0,
            record["escalated_by"],
            record["escalated_at"],
            1 if record["manual_forward_confirmed"] else 0,
            record["updated_by"],
            record["updated_at"],
            record["likes"],
            json.dumps(record["liked_by"], ensure_ascii=False),
            json.dumps(record["replies"], ensure_ascii=False),
        ),
    )
    return record


def _insert_service_pin_with_conn(conn: sqlite3.Connection, data: Dict[str, Any]) -> Dict[str, Any]:
    record = {
        "id": data["id"],
        "category": data["category"],
        "category_label": data["category_label"],
        "name": data["name"],
        "owner_name": data["owner_name"],
        "phone": data.get("phone", "") or "",
        "price_rate": data["price_rate"],
        "description": data["description"],
        "lat": float(data["lat"]),
        "lng": float(data["lng"]),
        "photo_url": data.get("photo_url", "") or "",
        "approval_status": data.get("approval_status", "PENDING"),
        "created_by": data["created_by"],
        "created_by_member_id": data.get("created_by_member_id", "") or "",
        "approved_by": data.get("approved_by"),
        "approved_at": data.get("approved_at"),
        "created_at": data["created_at"],
    }
    conn.execute(
        """
        INSERT INTO service_pins (
            id, category, category_label, name, owner_name, phone, price_rate,
            description, lat, lng, photo_url, approval_status, created_by,
            created_by_member_id, approved_by, approved_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            record["id"],
            record["category"],
            record["category_label"],
            record["name"],
            record["owner_name"],
            record["phone"],
            record["price_rate"],
            record["description"],
            record["lat"],
            record["lng"],
            record["photo_url"],
            record["approval_status"],
            record["created_by"],
            record["created_by_member_id"],
            record["approved_by"],
            record["approved_at"],
            record["created_at"],
        ),
    )
    return record


def _insert_rice_variety_with_conn(conn: sqlite3.Connection, data: Dict[str, Any]) -> Dict[str, Any]:
    record = {
        "code": data["code"].strip().upper(),
        "name_th": data["name_th"].strip(),
        "description": data.get("description", "") or "",
        "harvest_days": data.get("harvest_days"),
        "is_default": bool(data.get("is_default", False)),
        "created_by": data["created_by"],
        "created_at": data["created_at"],
    }
    conn.execute(
        """
        INSERT INTO rice_varieties (
            code, name_th, description, harvest_days, is_default, created_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            record["code"],
            record["name_th"],
            record["description"],
            record["harvest_days"],
            1 if record["is_default"] else 0,
            record["created_by"],
            record["created_at"],
        ),
    )
    return record


def _insert_rice_variety_request_with_conn(
    conn: sqlite3.Connection, data: Dict[str, Any]
) -> Dict[str, Any]:
    record = {
        "id": data["id"],
        "code": data["code"].strip().upper(),
        "name_th": data["name_th"].strip(),
        "description": data.get("description", "") or "",
        "harvest_days": data.get("harvest_days"),
        "requested_by": data["requested_by"],
        "requested_by_member_id": data.get("requested_by_member_id", "") or "",
        "requested_by_role": data["requested_by_role"],
        "requested_at": data["requested_at"],
        "president_approved": bool(data.get("president_approved", False)),
        "president_approved_by": data.get("president_approved_by"),
        "president_approved_at": data.get("president_approved_at"),
        "vice_president_approved": bool(data.get("vice_president_approved", False)),
        "vice_president_approved_by": data.get("vice_president_approved_by"),
        "vice_president_approved_at": data.get("vice_president_approved_at"),
        "admin_published": bool(data.get("admin_published", False)),
        "published_by": data.get("published_by"),
        "published_at": data.get("published_at"),
        "status": data.get("status", "PENDING_APPROVAL"),
        "rejection_reason": data.get("rejection_reason"),
    }
    conn.execute(
        """
        INSERT INTO rice_variety_requests (
            id, code, name_th, description, harvest_days,
            requested_by, requested_by_member_id, requested_by_role, requested_at,
            president_approved, president_approved_by, president_approved_at,
            vice_president_approved, vice_president_approved_by, vice_president_approved_at,
            admin_published, published_by, published_at, status, rejection_reason
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            record["id"],
            record["code"],
            record["name_th"],
            record["description"],
            record["harvest_days"],
            record["requested_by"],
            record["requested_by_member_id"],
            record["requested_by_role"],
            record["requested_at"],
            1 if record["president_approved"] else 0,
            record["president_approved_by"],
            record["president_approved_at"],
            1 if record["vice_president_approved"] else 0,
            record["vice_president_approved_by"],
            record["vice_president_approved_at"],
            1 if record["admin_published"] else 0,
            record["published_by"],
            record["published_at"],
            record["status"],
            record["rejection_reason"],
        ),
    )
    return record


# --- Plots ---

def list_plots(member_id: Optional[str] = None, include_archived: bool = False, db_path: Optional[Path] = None) -> List[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        archive_clause = "" if include_archived else " AND archived = 0"
        if member_id:
            rows = conn.execute(
                f"SELECT * FROM plots WHERE member_id = ?{archive_clause} ORDER BY rowid ASC", (member_id,)
            ).fetchall()
        else:
            rows = conn.execute(f"SELECT * FROM plots WHERE 1=1{archive_clause} ORDER BY rowid ASC").fetchall()
        return [_row_to_plot(r) for r in rows]


def get_plot(plot_id: str, db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM plots WHERE id = ?", (plot_id,)).fetchone()
        return _row_to_plot(row) if row else None


def insert_plot(data: Dict[str, Any], db_path: Optional[Path] = None) -> Dict[str, Any]:
    with get_conn(db_path) as conn:
        return _insert_plot_with_conn(conn, data)


def update_plot(plot_id: str, fields: Dict[str, Any], db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    if not fields:
        return get_plot(plot_id, db_path)
    mapped: Dict[str, Any] = {}
    for k, v in fields.items():
        if k == "points":
            mapped["points_json"] = json.dumps(v, ensure_ascii=False)
        elif k == "lock_frame_on_manual_size":
            mapped[k] = 1 if v else 0
        elif k == "history_visibility":
            mapped[k] = normalize_visibility_mode_str(v)
        elif k == "shared_with":
            mapped["shared_with_json"] = json.dumps(normalize_shared_with(v), ensure_ascii=False)
        elif k == "archived":
            mapped[k] = 1 if v else 0
        elif k == "live_steps":
            mapped["live_steps_json"] = json.dumps(v or [], ensure_ascii=False)
        else:
            mapped[k] = v

    set_clause = ", ".join(f"{col} = ?" for col in mapped.keys())
    values = list(mapped.values()) + [plot_id]
    with get_conn(db_path) as conn:
        conn.execute(f"UPDATE plots SET {set_clause} WHERE id = ?", values)
        row = conn.execute("SELECT * FROM plots WHERE id = ?", (plot_id,)).fetchone()
        return _row_to_plot(row) if row else None


def insert_plot_edit_history(
    history_id: str,
    plot_id: str,
    snapshot: Dict[str, Any],
    edited_by: str,
    edited_by_role: str,
    change_summary: str,
    created_at: str,
    db_path: Optional[Path] = None,
) -> Dict[str, Any]:
    with get_conn(db_path) as conn:
        conn.execute(
            """
            INSERT INTO plot_edit_history (
                history_id, plot_id, snapshot_json, edited_by, edited_by_role, change_summary, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                history_id,
                plot_id,
                json.dumps(snapshot, ensure_ascii=False),
                edited_by,
                edited_by_role,
                change_summary,
                created_at,
            ),
        )
    return {
        "history_id": history_id,
        "plot_id": plot_id,
        "snapshot": snapshot,
        "edited_by": edited_by,
        "edited_by_role": edited_by_role,
        "change_summary": change_summary,
        "created_at": created_at,
    }


def list_plot_edit_history(
    plot_id: str, limit: int = 25, db_path: Optional[Path] = None
) -> List[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        rows = conn.execute(
            """
            SELECT history_id, plot_id, snapshot_json, edited_by, edited_by_role, change_summary, created_at
            FROM plot_edit_history
            WHERE plot_id = ?
            ORDER BY created_at DESC
            LIMIT ?
            """,
            (plot_id, limit),
        ).fetchall()
    result: List[Dict[str, Any]] = []
    for r in rows:
        result.append(
            {
                "history_id": r["history_id"],
                "plot_id": r["plot_id"],
                "snapshot": json.loads(r["snapshot_json"] or "{}"),
                "edited_by": r["edited_by"],
                "edited_by_role": r["edited_by_role"],
                "change_summary": r["change_summary"],
                "created_at": r["created_at"],
            }
        )
    return result


def get_plot_edit_history_entry(
    plot_id: str, history_id: str, db_path: Optional[Path] = None
) -> Optional[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        row = conn.execute(
            """
            SELECT history_id, plot_id, snapshot_json, edited_by, edited_by_role, change_summary, created_at
            FROM plot_edit_history
            WHERE plot_id = ? AND history_id = ?
            """,
            (plot_id, history_id),
        ).fetchone()
    if not row:
        return None
    return {
        "history_id": row["history_id"],
        "plot_id": row["plot_id"],
        "snapshot": json.loads(row["snapshot_json"] or "{}"),
        "edited_by": row["edited_by"],
        "edited_by_role": row["edited_by_role"],
        "change_summary": row["change_summary"],
        "created_at": row["created_at"],
    }


# --- Activity Logs ---

def list_activity_logs(
    plot_id: Optional[str] = None,
    member_id: Optional[str] = None,
    db_path: Optional[Path] = None,
) -> List[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        query = (
            "SELECT l.* FROM activity_logs l "
            "JOIN plots p ON l.plot_id = p.id "
            "WHERE 1=1"
        )
        params: List[Any] = []
        if plot_id:
            query += " AND l.plot_id = ?"
            params.append(plot_id)
        if member_id:
            query += " AND p.member_id = ?"
            params.append(member_id)
        query += " ORDER BY l.date DESC, l.rowid DESC"
        rows = conn.execute(query, params).fetchall()
        return [_row_to_log(r) for r in rows]


def get_activity_log(log_id: str, db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM activity_logs WHERE id = ?", (log_id,)).fetchone()
        return _row_to_log(row) if row else None


def insert_activity_log(data: Dict[str, Any], db_path: Optional[Path] = None) -> Dict[str, Any]:
    with get_conn(db_path) as conn:
        return _insert_activity_log_with_conn(conn, data)


def update_activity_log(
    log_id: str, fields: Dict[str, Any], db_path: Optional[Path] = None
) -> Optional[Dict[str, Any]]:
    if not fields:
        return get_activity_log(log_id, db_path)
    mapped: Dict[str, Any] = {}
    for k, v in fields.items():
        if k in ("done", "is_public"):
            mapped[k] = 1 if v else 0
        elif k == "liked_by":
            mapped["liked_by_json"] = json.dumps(v, ensure_ascii=False)
        elif k == "replies":
            mapped["replies_json"] = json.dumps(v, ensure_ascii=False)
        elif k == "custom_steps":
            mapped["custom_steps_json"] = json.dumps(v or [], ensure_ascii=False)
        else:
            mapped[k] = v

    set_clause = ", ".join(f"{col} = ?" for col in mapped.keys())
    values = list(mapped.values()) + [log_id]
    with get_conn(db_path) as conn:
        conn.execute(f"UPDATE activity_logs SET {set_clause} WHERE id = ?", values)
        row = conn.execute("SELECT * FROM activity_logs WHERE id = ?", (log_id,)).fetchone()
        return _row_to_log(row) if row else None


def delete_activity_log(log_id: str, db_path: Optional[Path] = None) -> bool:
    with get_conn(db_path) as conn:
        cur = conn.execute("DELETE FROM activity_logs WHERE id = ?", (log_id,))
        return cur.rowcount > 0


def delete_plot(plot_id: str, db_path: Optional[Path] = None) -> bool:
    with get_conn(db_path) as conn:
        conn.execute("DELETE FROM activity_logs WHERE plot_id = ?", (plot_id,))
        conn.execute("DELETE FROM plot_edit_history WHERE plot_id = ?", (plot_id,))
        cur = conn.execute("DELETE FROM plots WHERE id = ?", (plot_id,))
        return cur.rowcount > 0


def delete_issue_report(issue_id: str, db_path: Optional[Path] = None) -> bool:
    with get_conn(db_path) as conn:
        cur = conn.execute("DELETE FROM issue_reports WHERE id = ?", (issue_id,))
        return cur.rowcount > 0


def find_share_recipient(identifier: str, db_path: Optional[Path] = None) -> Optional[Dict[str, str]]:
    value = (identifier or "").strip()
    if not value:
        return None
    row = find_user_row_by_identifier(value, db_path)
    if not row:
        return None
    return {"user_id": row["user_id"], "member_id": row["member_id"], "name": row["name"], "email": row["email"] or ""}


def create_activity_log_share_request(data: Dict[str, Any], db_path: Optional[Path] = None) -> Dict[str, Any]:
    share_mode = data.get("share_mode") if data.get("share_mode") in ("VIEW_ONLY", "COPY_TO_USE") else "VIEW_ONLY"
    with get_conn(db_path) as conn:
        conn.execute(
            """INSERT INTO activity_log_share_requests
            (id, log_id, sender_member_id, sender_name, recipient_member_id, recipient_name, share_mode, copied_log_id, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 'PENDING', ?)
            ON CONFLICT(log_id, recipient_member_id) DO UPDATE SET
              id = excluded.id, sender_member_id = excluded.sender_member_id,
              sender_name = excluded.sender_name, recipient_name = excluded.recipient_name,
              share_mode = excluded.share_mode, copied_log_id = NULL,
              status = 'PENDING', created_at = excluded.created_at, responded_at = NULL""",
            (data["id"], data["log_id"], data["sender_member_id"], data["sender_name"],
             data["recipient_member_id"], data["recipient_name"], share_mode, data["created_at"]),
        )
        row = conn.execute(
            "SELECT * FROM activity_log_share_requests WHERE log_id = ? AND recipient_member_id = ?",
            (data["log_id"], data["recipient_member_id"]),
        ).fetchone()
        return dict(row)


def list_activity_log_share_requests(recipient_member_id: str, db_path: Optional[Path] = None) -> List[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        rows = conn.execute(
            """SELECT r.*, l.date, l.stage, l.title, l.note, l.done, l.photo_url,
                      l.by AS log_by, p.name AS plot_name
               FROM activity_log_share_requests r
               JOIN activity_logs l ON l.id = r.log_id
               JOIN plots p ON p.id = l.plot_id
               WHERE r.recipient_member_id = ? AND r.status IN ('PENDING', 'ACCEPTED')
               ORDER BY r.created_at DESC""",
            (recipient_member_id,),
        ).fetchall()
    return [dict(row) for row in rows]


def get_activity_log_share_request(request_id: str, db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM activity_log_share_requests WHERE id = ?", (request_id,)).fetchone()
        return dict(row) if row else None


def respond_activity_log_share_request(
    request_id: str,
    decision: str,
    responded_at: str,
    copied_log_id: Optional[str] = None,
    db_path: Optional[Path] = None,
) -> Optional[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        conn.execute(
            "UPDATE activity_log_share_requests SET status = ?, responded_at = ?, copied_log_id = COALESCE(?, copied_log_id) WHERE id = ? AND status = 'PENDING'",
            (decision, responded_at, copied_log_id, request_id),
        )
        row = conn.execute(
            """SELECT r.*, l.date, l.stage, l.title, l.note, l.done, l.photo_url,
                      l.by AS log_by, p.name AS plot_name
               FROM activity_log_share_requests r
               JOIN activity_logs l ON l.id = r.log_id
               JOIN plots p ON p.id = l.plot_id
               WHERE r.id = ?""",
            (request_id,),
        ).fetchone()
        return dict(row) if row else None


def respond_activity_log_share_request_atomic(
    request_id: str,
    recipient_member_id: str,
    decision: str,
    responded_at: str,
    target_plot_id: Optional[str] = None,
    actor_name: str = "",
    new_log_id: Optional[str] = None,
    db_path: Optional[Path] = None,
) -> Dict[str, Any]:
    """Atomically validate, optionally copy log for COPY_TO_USE, and finalize a share request."""
    target = resolve_db_path(db_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    is_primary_db = (
        db_path is None
        and not os.environ.get("THUNGLOM_DB_PATH", "").strip()
    )
    conn = sqlite3.connect(str(target), check_same_thread=False, timeout=15.0, isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA busy_timeout = 15000;")
    try:
        conn.execute("BEGIN IMMEDIATE;")
        req_row = conn.execute(
            "SELECT * FROM activity_log_share_requests WHERE id = ?", (request_id,)
        ).fetchone()
        if not req_row:
            conn.execute("ROLLBACK;")
            return {"ok": False, "code": 404, "detail": "ไม่พบคำขอแชร์"}
        req = dict(req_row)
        if not recipient_member_id or req["recipient_member_id"] != recipient_member_id:
            conn.execute("ROLLBACK;")
            return {"ok": False, "code": 403, "detail": "คำขอนี้ส่งถึงบัญชีสมาชิกอื่น"}
        if req["status"] != "PENDING":
            conn.execute("ROLLBACK;")
            return {"ok": False, "code": 409, "detail": "คำขอนี้ได้รับการตอบแล้ว"}

        copied_log_id: Optional[str] = None
        copied_log: Optional[Dict[str, Any]] = None
        if decision == "ACCEPTED" and req.get("share_mode") == "COPY_TO_USE":
            if not target_plot_id:
                conn.execute("ROLLBACK;")
                return {"ok": False, "code": 400, "detail": "กรุณาเลือกแปลงนาปลายทางสำหรับคัดลอกบันทึก"}
            src_row = conn.execute(
                "SELECT * FROM activity_logs WHERE id = ?", (req["log_id"],)
            ).fetchone()
            if not src_row:
                conn.execute("ROLLBACK;")
                return {"ok": False, "code": 404, "detail": "ไม่พบบันทึกต้นฉบับที่ถูกแชร์มา"}
            source_log = dict(src_row)
            copied_log_id = new_log_id or f"LOG-{uuid.uuid4().hex[:10].upper()}"
            sender_label = req.get("sender_name") or "สมาชิก"
            original_note = (source_log.get("note") or "").strip()
            copy_suffix = f"\n(คัดลอกจากการแชร์ของ {sender_label})"
            copied_log = _insert_activity_log_with_conn(
                conn,
                {
                    "id": copied_log_id,
                    "plot_id": target_plot_id,
                    "date": source_log.get("date") or responded_at[:10],
                    "stage": source_log.get("stage") or "ระยะเตรียมดินและเพาะกล้า",
                    "title": source_log.get("title") or "บันทึกที่คัดลอก",
                    "note": f"{original_note}{copy_suffix}".strip(),
                    "done": False,
                    "is_public": False,
                    "photo_url": source_log.get("photo_url") or "",
                    "by": actor_name or "สมาชิก",
                    "likes": 0,
                    "liked_by": [],
                },
            )

        cur = conn.execute(
            "UPDATE activity_log_share_requests SET status = ?, responded_at = ?, copied_log_id = COALESCE(?, copied_log_id) WHERE id = ? AND status = 'PENDING'",
            (decision, responded_at, copied_log_id, request_id),
        )
        if cur.rowcount == 0:
            conn.execute("ROLLBACK;")
            return {"ok": False, "code": 409, "detail": "คำขอนี้ได้รับการตอบแล้ว"}

        row = conn.execute(
            """SELECT r.*, l.date, l.stage, l.title, l.note, l.done, l.photo_url,
                      l.by AS log_by, p.name AS plot_name
               FROM activity_log_share_requests r
               JOIN activity_logs l ON l.id = r.log_id
               JOIN plots p ON p.id = l.plot_id
               WHERE r.id = ?""",
            (request_id,),
        ).fetchone()
        conn.execute("COMMIT;")

        if (
            is_primary_db
            and supabase_bridge.is_supabase_configured()
            and not supabase_bridge.is_internal_sync_active()
        ):
            touched = {"activity_log_share_requests"}
            if copied_log is not None:
                touched.add("activity_logs")
            supabase_bridge.schedule_background_table_sync(target, touched)

        result: Dict[str, Any] = {"ok": True, "data": dict(row) if row else None}
        if copied_log is not None:
            result["copied_log"] = copied_log
        return result
    except Exception:
        try:
            conn.execute("ROLLBACK;")
        except Exception:
            pass
        raise
    finally:
        conn.close()


# --- Issue Reports ---

def list_issue_reports(
    target_audience: Optional[str] = None, db_path: Optional[Path] = None
) -> List[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        if target_audience and target_audience != "ALL":
            rows = conn.execute(
                "SELECT * FROM issue_reports WHERE target_audience = ? ORDER BY date DESC, rowid DESC",
                (target_audience,),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM issue_reports ORDER BY date DESC, rowid DESC"
            ).fetchall()
        return [_row_to_issue(r) for r in rows]


def get_issue_report(issue_id: str, db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM issue_reports WHERE id = ?", (issue_id,)).fetchone()
        return _row_to_issue(row) if row else None


def insert_issue_report(data: Dict[str, Any], db_path: Optional[Path] = None) -> Dict[str, Any]:
    with get_conn(db_path) as conn:
        return _insert_issue_report_with_conn(conn, data)


def update_issue_report(
    issue_id: str, fields: Dict[str, Any], db_path: Optional[Path] = None
) -> Optional[Dict[str, Any]]:
    if not fields:
        return get_issue_report(issue_id, db_path)
    mapped: Dict[str, Any] = {}
    for k, v in fields.items():
        if k in ("member_reviewed", "escalated_to_president", "manual_forward_confirmed"):
            mapped[k] = 1 if v else 0
        elif k == "liked_by":
            mapped["liked_by_json"] = json.dumps(v, ensure_ascii=False)
        elif k == "replies":
            mapped["replies_json"] = json.dumps(v, ensure_ascii=False)
        elif k == "custom_steps":
            mapped["custom_steps_json"] = json.dumps(v or [], ensure_ascii=False)
        else:
            mapped[k] = v
    set_clause = ", ".join(f"{col} = ?" for col in mapped.keys())
    values = list(mapped.values()) + [issue_id]
    with get_conn(db_path) as conn:
        conn.execute(f"UPDATE issue_reports SET {set_clause} WHERE id = ?", values)
        row = conn.execute("SELECT * FROM issue_reports WHERE id = ?", (issue_id,)).fetchone()
        return _row_to_issue(row) if row else None


# --- Service Pins ---

def list_service_pins(
    category: Optional[str] = None,
    approval_status: Optional[str] = None,
    db_path: Optional[Path] = None,
) -> List[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        query = "SELECT * FROM service_pins WHERE 1=1"
        params: List[Any] = []
        if category and category != "ALL":
            query += " AND category = ?"
            params.append(category)
        if approval_status and approval_status != "ALL":
            query += " AND approval_status = ?"
            params.append(approval_status)
        query += " ORDER BY rowid DESC"
        rows = conn.execute(query, params).fetchall()
        return [_row_to_pin(r) for r in rows]


def get_service_pin(pin_id: str, db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM service_pins WHERE id = ?", (pin_id,)).fetchone()
        return _row_to_pin(row) if row else None


def insert_service_pin(data: Dict[str, Any], db_path: Optional[Path] = None) -> Dict[str, Any]:
    with get_conn(db_path) as conn:
        return _insert_service_pin_with_conn(conn, data)


def update_service_pin(
    pin_id: str, fields: Dict[str, Any], db_path: Optional[Path] = None
) -> Optional[Dict[str, Any]]:
    if not fields:
        return get_service_pin(pin_id, db_path)
    set_clause = ", ".join(f"{col} = ?" for col in fields.keys())
    values = list(fields.values()) + [pin_id]
    with get_conn(db_path) as conn:
        conn.execute(f"UPDATE service_pins SET {set_clause} WHERE id = ?", values)
        row = conn.execute("SELECT * FROM service_pins WHERE id = ?", (pin_id,)).fetchone()
        return _row_to_pin(row) if row else None


def delete_service_pin(pin_id: str, db_path: Optional[Path] = None) -> bool:
    with get_conn(db_path) as conn:
        cur = conn.execute("DELETE FROM service_pins WHERE id = ?", (pin_id,))
        return cur.rowcount > 0


# --- Rice Varieties & Requests ---

def list_rice_varieties(db_path: Optional[Path] = None) -> List[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        rows = conn.execute("SELECT * FROM rice_varieties ORDER BY rowid ASC").fetchall()
        return [_row_to_rice_variety(r) for r in rows]


def get_rice_variety_by_code_or_name(
    code: str, name_th: str, db_path: Optional[Path] = None
) -> Optional[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM rice_varieties WHERE UPPER(code) = UPPER(?) OR LOWER(TRIM(name_th)) = LOWER(TRIM(?))",
            (code.strip(), name_th.strip()),
        ).fetchone()
        return _row_to_rice_variety(row) if row else None


def insert_rice_variety(data: Dict[str, Any], db_path: Optional[Path] = None) -> Dict[str, Any]:
    with get_conn(db_path) as conn:
        return _insert_rice_variety_with_conn(conn, data)


def list_rice_variety_requests(db_path: Optional[Path] = None) -> List[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        rows = conn.execute("SELECT * FROM rice_variety_requests ORDER BY rowid DESC").fetchall()
        return [_row_to_rice_variety_request(r) for r in rows]


def get_rice_variety_request(req_id: str, db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM rice_variety_requests WHERE id = ?", (req_id,)
        ).fetchone()
        return _row_to_rice_variety_request(row) if row else None


def has_active_rice_variety_request(
    code: str, name_th: str, db_path: Optional[Path] = None
) -> bool:
    with get_conn(db_path) as conn:
        row = conn.execute(
            """
            SELECT 1 FROM rice_variety_requests
            WHERE status != 'REJECTED'
              AND (UPPER(code) = UPPER(?) OR LOWER(TRIM(name_th)) = LOWER(TRIM(?)))
            LIMIT 1
            """,
            (code.strip(), name_th.strip()),
        ).fetchone()
        return row is not None


def insert_rice_variety_request(
    data: Dict[str, Any], db_path: Optional[Path] = None
) -> Dict[str, Any]:
    with get_conn(db_path) as conn:
        return _insert_rice_variety_request_with_conn(conn, data)


def update_rice_variety_request(
    req_id: str, fields: Dict[str, Any], db_path: Optional[Path] = None
) -> Optional[Dict[str, Any]]:
    if not fields:
        return get_rice_variety_request(req_id, db_path)
    mapped: Dict[str, Any] = {}
    for k, v in fields.items():
        if k in ("president_approved", "vice_president_approved", "admin_published"):
            mapped[k] = 1 if v else 0
        else:
            mapped[k] = v
    set_clause = ", ".join(f"{col} = ?" for col in mapped.keys())
    values = list(mapped.values()) + [req_id]
    with get_conn(db_path) as conn:
        conn.execute(f"UPDATE rice_variety_requests SET {set_clause} WHERE id = ?", values)
        row = conn.execute(
            "SELECT * FROM rice_variety_requests WHERE id = ?", (req_id,)
        ).fetchone()
        return _row_to_rice_variety_request(row) if row else None


# =============================================================================
# User Accounts, Profile Approval & Phone OTP Persistence
# =============================================================================

def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def hash_password(password: str, salt: Optional[str] = None) -> str:
    use_salt = salt or secrets.token_hex(8)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        use_salt.encode("utf-8"),
        120_000,
    ).hex()
    return f"{use_salt}${digest}"


def verify_password(password: str, stored_hash: str) -> bool:
    if "$" not in stored_hash:
        return False
    salt, expected = stored_hash.split("$", 1)
    candidate = hash_password(password, salt).split("$", 1)[1]
    return secrets.compare_digest(candidate, expected)


def normalize_phone_digits(raw: str) -> str:
    return re.sub(r"\D+", "", raw or "")


SEED_USER_ACCOUNTS: List[Dict[str, Any]] = [
    {
        "user_id": "U-01",
        "member_id": "M-101",
        "name": "นายอานุก (ประธานกลุ่ม)",
        "email": "anuk@thunglom.org",
        "phone": "081-234-5601",
        "phone_verified": True,
        "password": "password123",
        "role": "PRESIDENT",
        "role_label": "ประธานกลุ่มเมล็ดพันธุ์ข้าว",
        "auth_provider": "STANDARD",
    },
    {
        "user_id": "U-03",
        "member_id": "M-103",
        "name": "นายวัชรา เดชอุปการ (รองประธานกลุ่ม)",
        "email": "watchara@thunglom.org",
        "phone": "081-234-5602",
        "phone_verified": True,
        "password": "password123",
        "role": "VICE_PRESIDENT",
        "role_label": "รองประธานกลุ่มเมล็ดพันธุ์ข้าว",
        "auth_provider": "STANDARD",
    },
    {
        "user_id": "U-04",
        "member_id": "M-104",
        "name": "นายสมศักดิ์ รักนา (สมาชิกองค์กร ม.9)",
        "email": "member@thunglom.org",
        "phone": "089-411-1001",
        "phone_verified": True,
        "password": "password123",
        "role": "MEMBER",
        "role_label": "สมาชิกองค์กร",
        "auth_provider": "STANDARD",
    },
    {
        "user_id": "U-02",
        "member_id": "M-102",
        "name": "นางสาวดวงใจ ทุ่งล้อม (เกษตรกรเครือข่าย)",
        "email": "farmer1@thunglom.org",
        "phone": "086-511-2001",
        "phone_verified": True,
        "password": "password123",
        "role": "FARMER",
        "role_label": "เกษตรกรเครือข่าย",
        "auth_provider": "STANDARD",
    },
    {
        "user_id": "U-00",
        "member_id": "M-000",
        "name": "แอดมินส่วนกลาง (ผู้ดูแลระบบสารสนเทศ)",
        "email": "admin@thunglom.org",
        "phone": "081-100-9900",
        "phone_verified": True,
        "password": "password123",
        "role": "ADMIN",
        "role_label": "แอดมินดูแลระบบ",
        "auth_provider": "STANDARD",
    },
]


def _row_to_user_account(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "user_id": row["user_id"],
        "member_id": row["member_id"],
        "name": row["name"],
        "email": row["email"] or "",
        "phone": row["phone"] or "",
        "phone_verified": bool(row["phone_verified"]),
        "role": row["role"],
        "role_label": row["role_label"] or "",
        "avatar_url": row["avatar_url"] or "",
        "pending_name": row["pending_name"] or "",
        "pending_avatar_url": row["pending_avatar_url"] or "",
        "profile_approval_status": row["profile_approval_status"] or "APPROVED",
        "profile_approved_by": row["profile_approved_by"] or "",
        "account_status": row["account_status"] if "account_status" in row.keys() and row["account_status"] else "APPROVED",
        "account_approved_by": row["account_approved_by"] if "account_approved_by" in row.keys() and row["account_approved_by"] else "",
        "account_approved_at": row["account_approved_at"] if "account_approved_at" in row.keys() and row["account_approved_at"] else "",
        "account_rejection_reason": row["account_rejection_reason"] if "account_rejection_reason" in row.keys() and row["account_rejection_reason"] else "",
        "is_suspended": bool(row["is_suspended"]) if "is_suspended" in row.keys() else False,
        "auth_provider": row["auth_provider"] or "STANDARD",
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def _insert_user_account_with_conn(conn: sqlite3.Connection, data: Dict[str, Any]) -> Dict[str, Any]:
    now = _utc_now_iso()
    pw_hash = data.get("password_hash") or hash_password(data.get("password", "password123"))
    conn.execute(
        """
        INSERT INTO user_accounts (
            user_id, member_id, name, email, phone, phone_verified,
            password_hash, role, role_label, avatar_url,
            pending_name, pending_avatar_url, profile_approval_status, profile_approved_by,
            account_status, account_approved_by, account_approved_at, account_rejection_reason,
            otp_code, otp_purpose, auth_provider, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            data["user_id"],
            data["member_id"],
            data["name"],
            (data.get("email") or "").strip().lower(),
            (data.get("phone") or "").strip(),
            1 if data.get("phone_verified") else 0,
            pw_hash,
            data.get("role", "FARMER"),
            data.get("role_label", "เกษตรกรเครือข่าย"),
            data.get("avatar_url", ""),
            "",
            "",
            "APPROVED",
            "",
            data.get("account_status", "APPROVED"),
            data.get("account_approved_by", ""),
            data.get("account_approved_at", ""),
            data.get("account_rejection_reason", ""),
            "",
            "",
            data.get("auth_provider", "STANDARD"),
            now,
            now,
        ),
    )
    row = conn.execute("SELECT * FROM user_accounts WHERE user_id = ?", (data["user_id"],)).fetchone()
    assert row is not None
    return _row_to_user_account(row)


def get_user_account(user_id: str, db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM user_accounts WHERE user_id = ?", (user_id,)).fetchone()
        return _row_to_user_account(row) if row else None


def find_user_row_by_identifier(
    identifier: str, db_path: Optional[Path] = None
) -> Optional[Dict[str, Any]]:
    q = (identifier or "").strip()
    if not q:
        return None
    q_lower = q.lower()
    q_digits = normalize_phone_digits(q)
    with get_conn(db_path) as conn:
        rows = conn.execute("SELECT * FROM user_accounts").fetchall()
        for r in rows:
            email = (r["email"] or "").strip().lower()
            name = (r["name"] or "").strip().lower()
            member_id = (r["member_id"] or "").strip().lower()
            phone_digits = normalize_phone_digits(r["phone"] or "")
            if q_lower == email and email:
                return dict(r)
            if q_lower == member_id and member_id:
                return dict(r)
            if q_lower == name or (len(q_lower) >= 3 and q_lower in name):
                return dict(r)
            if q_digits and len(q_digits) >= 9 and phone_digits == q_digits:
                return dict(r)
    return None


def create_user_account(data: Dict[str, Any], db_path: Optional[Path] = None) -> Dict[str, Any]:
    with get_conn(db_path) as conn:
        return _insert_user_account_with_conn(conn, data)


def update_user_password(
    user_id: str, new_password: str, db_path: Optional[Path] = None
) -> Optional[Dict[str, Any]]:
    now = _utc_now_iso()
    pw_hash = hash_password(new_password)
    with get_conn(db_path) as conn:
        conn.execute(
            "UPDATE user_accounts SET password_hash = ?, otp_code = '', otp_purpose = '', updated_at = ? WHERE user_id = ?",
            (pw_hash, now, user_id),
        )
        row = conn.execute("SELECT * FROM user_accounts WHERE user_id = ?", (user_id,)).fetchone()
        return _row_to_user_account(row) if row else None


def update_user_contact(
    user_id: str, phone: Optional[str], email: Optional[str], db_path: Optional[Path] = None
) -> Optional[Dict[str, Any]]:
    now = _utc_now_iso()
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM user_accounts WHERE user_id = ?", (user_id,)).fetchone()
        if not row:
            return None
        next_phone = row["phone"] if phone is None else phone.strip()
        next_email = row["email"] if email is None else email.strip().lower()
        phone_changed = normalize_phone_digits(next_phone) != normalize_phone_digits(row["phone"] or "")
        next_verified = 0 if phone_changed else int(row["phone_verified"])
        conn.execute(
            "UPDATE user_accounts SET phone = ?, email = ?, phone_verified = ?, updated_at = ? WHERE user_id = ?",
            (next_phone, next_email, next_verified, now, user_id),
        )
        updated = conn.execute("SELECT * FROM user_accounts WHERE user_id = ?", (user_id,)).fetchone()
        return _row_to_user_account(updated) if updated else None


def request_profile_change(
    user_id: str,
    pending_name: Optional[str],
    pending_avatar_url: Optional[str],
    db_path: Optional[Path] = None,
) -> Optional[Dict[str, Any]]:
    now = _utc_now_iso()
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM user_accounts WHERE user_id = ?", (user_id,)).fetchone()
        if not row:
            return None
        next_pending_name = (pending_name or "").strip() or row["name"]
        next_pending_avatar = (
            row["avatar_url"] if pending_avatar_url is None else pending_avatar_url.strip()
        )
        conn.execute(
            """
            UPDATE user_accounts
            SET pending_name = ?, pending_avatar_url = ?, profile_approval_status = 'PENDING',
                profile_approved_by = '', updated_at = ?
            WHERE user_id = ?
            """,
            (next_pending_name, next_pending_avatar, now, user_id),
        )
        updated = conn.execute("SELECT * FROM user_accounts WHERE user_id = ?", (user_id,)).fetchone()
        return _row_to_user_account(updated) if updated else None


def list_pending_profile_requests(db_path: Optional[Path] = None) -> List[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM user_accounts WHERE profile_approval_status = 'PENDING' ORDER BY updated_at DESC"
        ).fetchall()
        return [_row_to_user_account(r) for r in rows]


def list_user_accounts(db_path: Optional[Path] = None) -> List[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        rows = conn.execute("SELECT * FROM user_accounts ORDER BY created_at ASC, rowid ASC").fetchall()
        return [_row_to_user_account(r) for r in rows]


def update_user_role(
    user_id: str, role: str, role_label: str, db_path: Optional[Path] = None
) -> Optional[Dict[str, Any]]:
    now = _utc_now_iso()
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM user_accounts WHERE user_id = ?", (user_id,)).fetchone()
        if not row:
            return None
        conn.execute(
            "UPDATE user_accounts SET role = ?, role_label = ?, updated_at = ? WHERE user_id = ?",
            (role, role_label, now, user_id),
        )
        updated = conn.execute("SELECT * FROM user_accounts WHERE user_id = ?", (user_id,)).fetchone()
        return _row_to_user_account(updated) if updated else None


def approve_user_account(
    user_id: str,
    decision: str,
    approver_name: str,
    reason: str = "",
    db_path: Optional[Path] = None,
) -> Optional[Dict[str, Any]]:
    now = _utc_now_iso()
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM user_accounts WHERE user_id = ?", (user_id,)).fetchone()
        if not row:
            return None
        conn.execute(
            """
            UPDATE user_accounts
            SET account_status = ?, account_approved_by = ?, account_approved_at = ?,
                account_rejection_reason = ?, updated_at = ?
            WHERE user_id = ?
            """,
            (
                decision,
                approver_name,
                now,
                reason.strip() if decision == "REJECTED" else "",
                now,
                user_id,
            ),
        )
        updated = conn.execute("SELECT * FROM user_accounts WHERE user_id = ?", (user_id,)).fetchone()
        return _row_to_user_account(updated) if updated else None


def get_rice_market_state(db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM rice_market_state WHERE id = 'DEFAULT'").fetchone()
        if not row:
            return None
        return {
            "mode": row["mode"],
            "source_label": row["source_label"],
            "updated_by": row["updated_by"],
            "updated_at": row["updated_at"],
            "items": json.loads(row["items_json"] or "[]"),
        }


def save_rice_market_state(
    items: List[Dict[str, Any]],
    mode: str,
    source_label: str,
    updated_by: str,
    db_path: Optional[Path] = None,
) -> Dict[str, Any]:
    now = _utc_now_iso()
    payload_json = json.dumps(items, ensure_ascii=False)
    with get_conn(db_path) as conn:
        conn.execute(
            """
            INSERT INTO rice_market_state (id, mode, source_label, updated_by, updated_at, items_json)
            VALUES ('DEFAULT', ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                mode = excluded.mode,
                source_label = excluded.source_label,
                updated_by = excluded.updated_by,
                updated_at = excluded.updated_at,
                items_json = excluded.items_json
            """,
            (mode, source_label, updated_by, now, payload_json),
        )
    return {
        "mode": mode,
        "source_label": source_label,
        "updated_by": updated_by,
        "updated_at": now,
        "items": items,
    }


def approve_profile_change(
    user_id: str, decision: str, approver_name: str, db_path: Optional[Path] = None
) -> Optional[Dict[str, Any]]:
    now = _utc_now_iso()
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM user_accounts WHERE user_id = ?", (user_id,)).fetchone()
        if not row:
            return None
        if decision == "APPROVED":
            next_name = (row["pending_name"] or "").strip() or row["name"]
            next_avatar = row["pending_avatar_url"] if row["pending_avatar_url"] is not None else row["avatar_url"]
            conn.execute(
                """
                UPDATE user_accounts
                SET name = ?, avatar_url = ?, pending_name = '', pending_avatar_url = '',
                    profile_approval_status = 'APPROVED', profile_approved_by = ?, updated_at = ?
                WHERE user_id = ?
                """,
                (next_name, next_avatar, approver_name, now, user_id),
            )
        else:
            conn.execute(
                """
                UPDATE user_accounts
                SET pending_name = '', pending_avatar_url = '',
                    profile_approval_status = 'REJECTED', profile_approved_by = ?, updated_at = ?
                WHERE user_id = ?
                """,
                (approver_name, now, user_id),
            )
        updated = conn.execute("SELECT * FROM user_accounts WHERE user_id = ?", (user_id,)).fetchone()
        return _row_to_user_account(updated) if updated else None


def issue_otp_for_user(
    user_id: str, purpose: str, db_path: Optional[Path] = None
) -> Optional[str]:
    now = _utc_now_iso()
    otp = f"{secrets.randbelow(900000) + 100000}"
    with get_conn(db_path) as conn:
        conn.execute(
            "UPDATE user_accounts SET otp_code = ?, otp_purpose = ?, updated_at = ? WHERE user_id = ?",
            (otp, purpose, now, user_id),
        )
    return otp


def verify_reset_otp_and_change_password(
    user_id: str, otp_code: str, new_password: str, db_path: Optional[Path] = None
) -> tuple[bool, Optional[Dict[str, Any]]]:
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM user_accounts WHERE user_id = ?", (user_id,)).fetchone()
        if not row:
            return False, None
        expected = (row["otp_code"] or "").strip()
        if not expected or expected != (otp_code or "").strip() or row["otp_purpose"] != "RESET_PASSWORD":
            return False, _row_to_user_account(row)
    updated = update_user_password(user_id, new_password, db_path)
    return True, updated


def verify_email_otp_and_update(
    user_id: str, email: str, otp_code: str, db_path: Optional[Path] = None
) -> tuple[bool, Optional[Dict[str, Any]]]:
    normalized = (email or "").strip().lower()
    expected_purpose = f"VERIFY_EMAIL:{normalized}"
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM user_accounts WHERE user_id = ?", (user_id,)).fetchone()
        if not row:
            return False, None
        expected = (row["otp_code"] or "").strip()
        if not expected or expected != (otp_code or "").strip() or row["otp_purpose"] != expected_purpose:
            return False, _row_to_user_account(row)
        phone_val = row["phone"] or ""
    updated = update_user_contact(user_id, phone_val, normalized, db_path)
    if updated:
        with get_conn(db_path) as conn:
            conn.execute(
                "UPDATE user_accounts SET otp_code = '', otp_purpose = '' WHERE user_id = ?",
                (user_id,),
            )
    return True, updated


def set_user_suspended(
    user_id: str,
    suspended: bool,
    db_path: Optional[Path] = None,
) -> Optional[Dict[str, Any]]:
    now = _utc_now_iso()
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM user_accounts WHERE user_id = ?", (user_id,)).fetchone()
        if not row:
            return None
        conn.execute(
            "UPDATE user_accounts SET is_suspended = ?, updated_at = ? WHERE user_id = ?",
            (1 if suspended else 0, now, user_id),
        )
        updated = conn.execute("SELECT * FROM user_accounts WHERE user_id = ?", (user_id,)).fetchone()
        return _row_to_user_account(updated) if updated else None


def admin_update_user_account(
    user_id: str,
    updates: Dict[str, Any],
    db_path: Optional[Path] = None,
) -> Optional[Dict[str, Any]]:
    now = _utc_now_iso()
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM user_accounts WHERE user_id = ?", (user_id,)).fetchone()
        if not row:
            return None
        next_name = (updates.get("name") if updates.get("name") is not None else row["name"]).strip()
        next_member_id = (
            updates.get("member_id") if updates.get("member_id") is not None else row["member_id"]
        ).strip()
        next_phone = (updates.get("phone") if updates.get("phone") is not None else row["phone"]).strip()
        next_email = (
            updates.get("email") if updates.get("email") is not None else row["email"]
        ).strip().lower()
        next_role = updates.get("role") if updates.get("role") is not None else row["role"]
        next_role_label = (
            updates.get("role_label") if updates.get("role_label") is not None else row["role_label"]
        )
        next_status = (
            updates.get("account_status")
            if updates.get("account_status") is not None
            else row["account_status"]
        )
        next_pw_hash = (
            hash_password(updates["password"])
            if updates.get("password")
            else row["password_hash"]
        )
        conn.execute(
            """
            UPDATE user_accounts
            SET name = ?, member_id = ?, phone = ?, email = ?, role = ?, role_label = ?,
                account_status = ?, password_hash = ?, updated_at = ?
            WHERE user_id = ?
            """,
            (
                next_name,
                next_member_id,
                next_phone,
                next_email,
                next_role,
                next_role_label,
                next_status,
                next_pw_hash,
                now,
                user_id,
            ),
        )
        updated = conn.execute("SELECT * FROM user_accounts WHERE user_id = ?", (user_id,)).fetchone()
        return _row_to_user_account(updated) if updated else None


def delete_user_account(user_id: str, db_path: Optional[Path] = None) -> bool:
    with get_conn(db_path) as conn:
        cur = conn.execute("DELETE FROM user_accounts WHERE user_id = ?", (user_id,))
        return cur.rowcount > 0


def append_system_audit_log(
    actor_name: str,
    actor_role: str,
    action: str,
    target_type: str,
    target_id: str = "",
    detail: str = "",
    db_path: Optional[Path] = None,
) -> Dict[str, Any]:
    log_id = f"AUD-{uuid.uuid4().hex[:8].upper()}"
    now = _utc_now_iso()
    with get_conn(db_path) as conn:
        conn.execute(
            """
            INSERT INTO system_audit_logs (id, actor_name, actor_role, action, target_type, target_id, detail, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (log_id, actor_name, actor_role, action, target_type, target_id, detail, now),
        )
    return {
        "id": log_id,
        "actor_name": actor_name,
        "actor_role": actor_role,
        "action": action,
        "target_type": target_type,
        "target_id": target_id,
        "detail": detail,
        "created_at": now,
    }


def list_system_audit_logs(limit: int = 80, db_path: Optional[Path] = None) -> List[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM system_audit_logs ORDER BY created_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
        return [dict(r) for r in rows]


def _row_to_note_folder(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "description": row["description"],
        "owner_member_id": row["owner_member_id"],
        "owner_name": row["owner_name"],
        "visibility_mode": row["visibility_mode"],
        "shared_with": normalize_shared_with(row["shared_with_json"]) if "shared_with_json" in row.keys() else [],
        "color": row["color"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def list_note_folders(db_path: Optional[Path] = None) -> List[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        rows = conn.execute("SELECT * FROM note_folders ORDER BY created_at DESC").fetchall()
        return [_row_to_note_folder(r) for r in rows]


def get_note_folder(folder_id: str, db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM note_folders WHERE id = ?", (folder_id,)).fetchone()
        return _row_to_note_folder(row) if row else None


def insert_note_folder(record: Dict[str, Any], db_path: Optional[Path] = None) -> Dict[str, Any]:
    now = _utc_now_iso()
    shared_with = normalize_shared_with(record.get("shared_with"))
    with get_conn(db_path) as conn:
        conn.execute(
            """
            INSERT INTO note_folders (id, name, description, owner_member_id, owner_name, visibility_mode, shared_with_json, color, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record["id"],
                record["name"],
                record.get("description", ""),
                record["owner_member_id"],
                record["owner_name"],
                record.get("visibility_mode", "PRIVATE"),
                json.dumps(shared_with, ensure_ascii=False),
                record.get("color", "#1b5e20"),
                now,
                now,
            ),
        )
        row = conn.execute("SELECT * FROM note_folders WHERE id = ?", (record["id"],)).fetchone()
        return _row_to_note_folder(row)


def update_note_folder(folder_id: str, updates: Dict[str, Any], db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    allowed = {"name", "description", "visibility_mode", "color", "shared_with"}
    fields: Dict[str, Any] = {}
    for k, v in updates.items():
        if k not in allowed:
            continue
        if k == "shared_with":
            fields["shared_with_json"] = json.dumps(normalize_shared_with(v), ensure_ascii=False)
        else:
            fields[k] = v
    if not fields:
        return get_note_folder(folder_id, db_path=db_path)
    fields["updated_at"] = _utc_now_iso()
    set_clause = ", ".join(f"{k} = ?" for k in fields)
    values = list(fields.values()) + [folder_id]
    with get_conn(db_path) as conn:
        conn.execute(f"UPDATE note_folders SET {set_clause} WHERE id = ?", values)
        row = conn.execute("SELECT * FROM note_folders WHERE id = ?", (folder_id,)).fetchone()
        return _row_to_note_folder(row) if row else None


def delete_note_folder(folder_id: str, db_path: Optional[Path] = None) -> bool:
    with get_conn(db_path) as conn:
        # ย้ายโน้ตที่อยู่ในแฟ้มนี้กลับไปหน้าโน้ตนอกแฟ้มแทนการลบทิ้ง
        conn.execute("UPDATE quick_notes SET folder_id = '', updated_at = ? WHERE folder_id = ?", (_utc_now_iso(), folder_id))
        cur = conn.execute("DELETE FROM note_folders WHERE id = ?", (folder_id,))
        return cur.rowcount > 0


def _row_to_quick_note(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "folder_id": row["folder_id"],
        "title": row["title"],
        "note": row["note"],
        "stage": row["stage"],
        "date": row["date"],
        "visibility_mode": row["visibility_mode"],
        "shared_with": normalize_shared_with(row["shared_with_json"]) if "shared_with_json" in row.keys() else [],
        "is_done": bool(row["is_done"]),
        "owner_member_id": row["owner_member_id"],
        "owner_name": row["owner_name"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def list_quick_notes(db_path: Optional[Path] = None) -> List[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        rows = conn.execute("SELECT * FROM quick_notes ORDER BY created_at DESC").fetchall()
        return [_row_to_quick_note(r) for r in rows]


def get_quick_note(note_id: str, db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM quick_notes WHERE id = ?", (note_id,)).fetchone()
        return _row_to_quick_note(row) if row else None


def insert_quick_note(record: Dict[str, Any], db_path: Optional[Path] = None) -> Dict[str, Any]:
    now = _utc_now_iso()
    shared_with = normalize_shared_with(record.get("shared_with"))
    with get_conn(db_path) as conn:
        conn.execute(
            """
            INSERT INTO quick_notes (id, folder_id, title, note, stage, date, visibility_mode, shared_with_json, is_done, owner_member_id, owner_name, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record["id"],
                record.get("folder_id", ""),
                record["title"],
                record.get("note", ""),
                record.get("stage", "บันทึกทั่วไป"),
                record.get("date", now[:10]),
                record.get("visibility_mode", "PRIVATE"),
                json.dumps(shared_with, ensure_ascii=False),
                1 if record.get("is_done") else 0,
                record["owner_member_id"],
                record["owner_name"],
                now,
                now,
            ),
        )
        row = conn.execute("SELECT * FROM quick_notes WHERE id = ?", (record["id"],)).fetchone()
        return _row_to_quick_note(row)


def update_quick_note(note_id: str, updates: Dict[str, Any], db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    allowed = {"folder_id", "title", "note", "stage", "date", "visibility_mode", "is_done", "shared_with"}
    fields: Dict[str, Any] = {}
    for k, v in updates.items():
        if k not in allowed:
            continue
        if k == "is_done":
            fields[k] = 1 if v else 0
        elif k == "shared_with":
            fields["shared_with_json"] = json.dumps(normalize_shared_with(v), ensure_ascii=False)
        else:
            fields[k] = v
    if not fields:
        return get_quick_note(note_id, db_path=db_path)
    fields["updated_at"] = _utc_now_iso()
    set_clause = ", ".join(f"{k} = ?" for k in fields)
    values = list(fields.values()) + [note_id]
    with get_conn(db_path) as conn:
        conn.execute(f"UPDATE quick_notes SET {set_clause} WHERE id = ?", values)
        row = conn.execute("SELECT * FROM quick_notes WHERE id = ?", (note_id,)).fetchone()
        return _row_to_quick_note(row) if row else None


def delete_quick_note(note_id: str, db_path: Optional[Path] = None) -> bool:
    with get_conn(db_path) as conn:
        cur = conn.execute("DELETE FROM quick_notes WHERE id = ?", (note_id,))
        return cur.rowcount > 0


def _row_to_plot_size_request(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "plot_id": row["plot_id"],
        "plot_name": row["plot_name"],
        "requested_by": row["requested_by"],
        "requested_by_member_id": row["requested_by_member_id"],
        "points": json.loads(row["points_json"] or "[]"),
        "rai": row["rai"],
        "ngan": row["ngan"],
        "wah": row["wah"],
        "decimal_rai": row["decimal_rai"],
        "area_sqm": row["area_sqm"],
        "lock_frame_on_manual_size": bool(row["lock_frame_on_manual_size"]),
        "manual_size_note": row["manual_size_note"],
        "status": row["status"],
        "reviewed_by": row["reviewed_by"],
        "reviewed_at": row["reviewed_at"],
        "rejection_reason": row["rejection_reason"],
        "created_at": row["created_at"],
    }


def list_plot_size_requests(
    status_filter: Optional[str] = None,
    db_path: Optional[Path] = None,
) -> List[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        if status_filter:
            rows = conn.execute(
                "SELECT * FROM plot_size_requests WHERE status = ? ORDER BY created_at DESC",
                (status_filter,),
            ).fetchall()
        else:
            rows = conn.execute("SELECT * FROM plot_size_requests ORDER BY created_at DESC").fetchall()
        return [_row_to_plot_size_request(r) for r in rows]


def get_plot_size_request(req_id: str, db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM plot_size_requests WHERE id = ?", (req_id,)).fetchone()
        return _row_to_plot_size_request(row) if row else None


def insert_plot_size_request(record: Dict[str, Any], db_path: Optional[Path] = None) -> Dict[str, Any]:
    now = _utc_now_iso()
    with get_conn(db_path) as conn:
        conn.execute(
            """
            INSERT INTO plot_size_requests (
                id, plot_id, plot_name, requested_by, requested_by_member_id,
                points_json, rai, ngan, wah, decimal_rai, area_sqm,
                lock_frame_on_manual_size, manual_size_note, status, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)
            """,
            (
                record["id"],
                record["plot_id"],
                record["plot_name"],
                record["requested_by"],
                record["requested_by_member_id"],
                json.dumps(record.get("points", [])),
                record["rai"],
                record["ngan"],
                record["wah"],
                record["decimal_rai"],
                record["area_sqm"],
                1 if record.get("lock_frame_on_manual_size") else 0,
                record.get("manual_size_note", ""),
                now,
            ),
        )
        row = conn.execute("SELECT * FROM plot_size_requests WHERE id = ?", (record["id"],)).fetchone()
        return _row_to_plot_size_request(row)


def update_plot_size_request(req_id: str, updates: Dict[str, Any], db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    allowed = {"status", "reviewed_by", "reviewed_at", "rejection_reason"}
    fields = {k: v for k, v in updates.items() if k in allowed}
    if not fields:
        return get_plot_size_request(req_id, db_path=db_path)
    set_clause = ", ".join(f"{k} = ?" for k in fields)
    values = list(fields.values()) + [req_id]
    with get_conn(db_path) as conn:
        conn.execute(f"UPDATE plot_size_requests SET {set_clause} WHERE id = ?", values)
        row = conn.execute("SELECT * FROM plot_size_requests WHERE id = ?", (req_id,)).fetchone()
        return _row_to_plot_size_request(row) if row else None


def _row_to_log_subnote(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "log_id": row["log_id"],
        "author_id": row["author_id"],
        "author_name": row["author_name"],
        "content": row["content"],
        "visibility_mode": row["visibility_mode"],
        "created_at": row["created_at"],
    }


def list_log_subnotes(log_id: Optional[str] = None, db_path: Optional[Path] = None) -> List[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        if log_id:
            rows = conn.execute(
                "SELECT * FROM log_subnotes WHERE log_id = ? ORDER BY created_at ASC",
                (log_id,),
            ).fetchall()
        else:
            rows = conn.execute("SELECT * FROM log_subnotes ORDER BY created_at ASC").fetchall()
        return [_row_to_log_subnote(r) for r in rows]


def get_log_subnote(subnote_id: str, db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM log_subnotes WHERE id = ?", (subnote_id,)).fetchone()
        return _row_to_log_subnote(row) if row else None


def insert_log_subnote(record: Dict[str, Any], db_path: Optional[Path] = None) -> Dict[str, Any]:
    now = _utc_now_iso()
    with get_conn(db_path) as conn:
        conn.execute(
            """
            INSERT INTO log_subnotes (id, log_id, author_id, author_name, content, visibility_mode, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record["id"],
                record["log_id"],
                record["author_id"],
                record["author_name"],
                record["content"],
                record.get("visibility_mode", "GROUP_ONLY"),
                now,
            ),
        )
        row = conn.execute("SELECT * FROM log_subnotes WHERE id = ?", (record["id"],)).fetchone()
        return _row_to_log_subnote(row)


def update_log_subnote(subnote_id: str, updates: Dict[str, Any], db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    allowed = {"content", "visibility_mode", "log_id"}
    fields = {k: v for k, v in updates.items() if k in allowed and v is not None}
    if not fields:
        return get_log_subnote(subnote_id, db_path=db_path)
    set_clause = ", ".join(f"{k} = ?" for k in fields)
    values = list(fields.values()) + [subnote_id]
    with get_conn(db_path) as conn:
        conn.execute(f"UPDATE log_subnotes SET {set_clause} WHERE id = ?", values)
        row = conn.execute("SELECT * FROM log_subnotes WHERE id = ?", (subnote_id,)).fetchone()
        return _row_to_log_subnote(row) if row else None


def delete_log_subnote(subnote_id: str, db_path: Optional[Path] = None) -> bool:
    with get_conn(db_path) as conn:
        cur = conn.execute("DELETE FROM log_subnotes WHERE id = ?", (subnote_id,))
        return cur.rowcount > 0


def _row_to_scheduled_alert(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "owner_member_id": row["owner_member_id"],
        "owner_name": row["owner_name"],
        "mode": row["mode"],
        "time": row["time"],
        "window_start": row["window_start"],
        "window_end": row["window_end"],
        "interval_mins": int(row["interval_mins"]),
        "subject": row["subject"],
        "body": row["body"],
        "with_email": bool(row["with_email"]),
        "email_to": row["email_to"],
        "webhook_url": row["webhook_url"],
        "date_mode": row["date_mode"],
        "date": row["date"],
        "date_start": row["date_start"],
        "date_end": row["date_end"],
        "enabled": bool(row["enabled"]),
        "last_fired_slot": row["last_fired_slot"],
        "source_kind": row["source_kind"],
        "source_id": row["source_id"],
        "created_at": row["created_at"],
    }


def list_scheduled_alerts(owner_member_id: Optional[str] = None, db_path: Optional[Path] = None) -> List[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        if owner_member_id:
            rows = conn.execute(
                "SELECT * FROM scheduled_alerts WHERE owner_member_id = ? ORDER BY created_at DESC",
                (owner_member_id,),
            ).fetchall()
        else:
            rows = conn.execute("SELECT * FROM scheduled_alerts ORDER BY created_at DESC").fetchall()
        return [_row_to_scheduled_alert(r) for r in rows]


def get_scheduled_alert(alert_id: str, db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM scheduled_alerts WHERE id = ?", (alert_id,)).fetchone()
        return _row_to_scheduled_alert(row) if row else None


def insert_scheduled_alert(record: Dict[str, Any], db_path: Optional[Path] = None) -> Dict[str, Any]:
    now = _utc_now_iso()
    with get_conn(db_path) as conn:
        conn.execute(
            """
            INSERT INTO scheduled_alerts (
                id, owner_member_id, owner_name, mode, time, window_start, window_end,
                interval_mins, subject, body, with_email, email_to, webhook_url,
                date_mode, date, date_start, date_end, enabled, last_fired_slot,
                source_kind, source_id, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                record["id"],
                record["owner_member_id"],
                record["owner_name"],
                record.get("mode", "ONCE"),
                record.get("time", "08:00"),
                record.get("window_start", "08:00"),
                record.get("window_end", "17:00"),
                int(record.get("interval_mins", 30)),
                record["subject"],
                record.get("body", ""),
                1 if record.get("with_email") else 0,
                record.get("email_to", ""),
                record.get("webhook_url", ""),
                record.get("date_mode", "EVERY_DAY"),
                record.get("date"),
                record.get("date_start"),
                record.get("date_end"),
                1 if record.get("enabled", True) else 0,
                record.get("last_fired_slot"),
                record.get("source_kind", "CUSTOM"),
                record.get("source_id", ""),
                now,
            ),
        )
        row = conn.execute("SELECT * FROM scheduled_alerts WHERE id = ?", (record["id"],)).fetchone()
        return _row_to_scheduled_alert(row)


def update_scheduled_alert(alert_id: str, updates: Dict[str, Any], db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    allowed = {"enabled", "last_fired_slot", "webhook_url", "email_to", "with_email"}
    fields: Dict[str, Any] = {}
    for k, v in updates.items():
        if k not in allowed or v is None:
            continue
        fields[k] = (1 if v else 0) if k in {"enabled", "with_email"} else v
    if not fields:
        return get_scheduled_alert(alert_id, db_path=db_path)
    set_clause = ", ".join(f"{k} = ?" for k in fields)
    values = list(fields.values()) + [alert_id]
    with get_conn(db_path) as conn:
        conn.execute(f"UPDATE scheduled_alerts SET {set_clause} WHERE id = ?", values)
        row = conn.execute("SELECT * FROM scheduled_alerts WHERE id = ?", (alert_id,)).fetchone()
        return _row_to_scheduled_alert(row) if row else None


def delete_scheduled_alert(alert_id: str, db_path: Optional[Path] = None) -> bool:
    with get_conn(db_path) as conn:
        cur = conn.execute("DELETE FROM scheduled_alerts WHERE id = ?", (alert_id,))
        return cur.rowcount > 0


# =============================================================================
# ศูนย์แจ้งเตือนรวม (Unified Notifications) & ตอบกลับใต้โน้ต (Note Replies)
# =============================================================================


def _row_to_notification(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "recipient_member_id": row["recipient_member_id"],
        "recipient_role_tier": row["recipient_role_tier"],
        "visibility_mode": row["visibility_mode"],
        "bucket": row["bucket"],
        "event_type": row["event_type"],
        "actor_member_id": row["actor_member_id"],
        "actor_name": row["actor_name"],
        "title": row["title"],
        "body": row["body"],
        "target_type": row["target_type"],
        "target_id": row["target_id"],
        "target_label": row["target_label"],
        "link_path": row["link_path"],
        "is_read": bool(row["is_read"]),
        "read_at": row["read_at"],
        "created_at": row["created_at"],
    }


def _notification_visible_to_actor(row: Dict[str, Any], member_id: str, role_tier: str) -> bool:
    """ตรวจสอบสิทธิ์ก่อนส่งแถบแจ้งเตือนให้ผู้ใช้ (ผู้เยี่ยมชม/สิทธิ์ไม่ถึงจะไม่เห็นเลย)"""
    tier = (role_tier or "public").lower()
    if tier == "public":
        return False

    recipient = (row.get("recipient_member_id") or "").strip()
    recipient_tier = (row.get("recipient_role_tier") or "MEMBER_UP").upper()
    vis = (row.get("visibility_mode") or "GROUP_ONLY").upper()

    # แอดมินเห็นได้ทุกแจ้งเตือนยกเว้นกรณีเฉพาะเจ้าของที่ระบุคนอื่น? ตามสเปก: ส่วนตัว = เจ้าของและแอดมิน
    if tier == "admin":
        return True

    # เจ้าของรายการโดยตรง (เช่น ผลการอนุมัติแปลง, ถูกสั่งแก้ข้อมูล, มีคนตอบโน้ต/แชร์แฟ้ม)
    if recipient and recipient == member_id:
        return True

    # แจ้งเตือนแบบเจาะจงผู้รับคนอื่น -> คนทั่วไป/สมาชิกอื่นห้ามเห็น
    if recipient and recipient not in ("*", "ALL_STAFF", "EXECUTIVES"):
        return False

    # กรองตามระดับสิทธิ์ต้นเรื่อง
    if vis == "PRIVATE":
        return False
    if recipient_tier == "EXECUTIVE_ONLY" or vis == "EXECUTIVE_ONLY":
        return tier in ("president", "vice_president", "admin")
    if recipient_tier == "MEMBER_UP" or vis == "GROUP_ONLY":
        return tier in ("member", "president", "vice_president", "admin")
    if recipient_tier == "OWNER_ONLY":
        return False
    return True


def insert_notification(record: Dict[str, Any], db_path: Optional[Path] = None) -> Dict[str, Any]:
    now = _utc_now_iso()
    notif_id = record.get("id") or f"NTF-{uuid.uuid4().hex[:10].upper()}"
    with get_conn(db_path) as conn:
        conn.execute(
            """
            INSERT INTO notifications (
                id, recipient_member_id, recipient_role_tier, visibility_mode,
                bucket, event_type, actor_member_id, actor_name,
                title, body, target_type, target_id, target_label,
                link_path, is_read, read_at, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                notif_id,
                str(record.get("recipient_member_id") or "").strip(),
                str(record.get("recipient_role_tier") or "MEMBER_UP").strip().upper(),
                str(record.get("visibility_mode") or "GROUP_ONLY").strip().upper(),
                str(record.get("bucket") or "IN_PROGRESS").strip().upper(),
                str(record.get("event_type") or "GENERAL").strip().upper(),
                str(record.get("actor_member_id") or "").strip(),
                str(record.get("actor_name") or "").strip(),
                str(record.get("title") or "").strip(),
                str(record.get("body") or "").strip(),
                str(record.get("target_type") or "").strip().upper(),
                str(record.get("target_id") or "").strip(),
                str(record.get("target_label") or "").strip(),
                str(record.get("link_path") or "/").strip(),
                1 if record.get("is_read") else 0,
                record.get("read_at"),
                now,
            ),
        )
        row = conn.execute("SELECT * FROM notifications WHERE id = ?", (notif_id,)).fetchone()
        return _row_to_notification(row)


def list_notifications_for_actor(
    member_id: str,
    role_tier: str,
    limit: int = 120,
    db_path: Optional[Path] = None,
) -> List[Dict[str, Any]]:
    if (role_tier or "public").lower() == "public":
        return []
    with get_conn(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM notifications ORDER BY created_at DESC LIMIT ?",
            (max(1, min(limit, 300)),),
        ).fetchall()
    result: List[Dict[str, Any]] = []
    for r in rows:
        item = _row_to_notification(r)
        if _notification_visible_to_actor(item, member_id, role_tier):
            # กฎ: คนที่กดทำรายการเองไม่ได้รับแจ้งเตือน ยกเว้นคำสั่งให้แก้ข้อมูล (REVISION_REQUEST)
            if (
                item["event_type"] != "REVISION_REQUEST"
                and item["actor_member_id"]
                and member_id
                and item["actor_member_id"] == member_id
            ):
                continue
            result.append(item)
    return result


def mark_notification_read(
    notification_id: str,
    member_id: str,
    role_tier: str,
    db_path: Optional[Path] = None,
) -> Optional[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        row = conn.execute("SELECT * FROM notifications WHERE id = ?", (notification_id,)).fetchone()
        if not row:
            return None
        item = _row_to_notification(row)
        if not _notification_visible_to_actor(item, member_id, role_tier):
            return None
        now = _utc_now_iso()
        conn.execute(
            "UPDATE notifications SET is_read = 1, read_at = COALESCE(read_at, ?) WHERE id = ?",
            (now, notification_id),
        )
        updated = conn.execute("SELECT * FROM notifications WHERE id = ?", (notification_id,)).fetchone()
        return _row_to_notification(updated) if updated else None


def mark_all_notifications_read(
    member_id: str,
    role_tier: str,
    db_path: Optional[Path] = None,
) -> int:
    items = list_notifications_for_actor(member_id, role_tier, limit=300, db_path=db_path)
    unread_ids = [item["id"] for item in items if not item["is_read"]]
    if not unread_ids:
        return 0
    now = _utc_now_iso()
    placeholders = ",".join("?" for _ in unread_ids)
    with get_conn(db_path) as conn:
        conn.execute(
            f"UPDATE notifications SET is_read = 1, read_at = COALESCE(read_at, ?) WHERE id IN ({placeholders})",
            [now, *unread_ids],
        )
    return len(unread_ids)


def insert_note_reply(record: Dict[str, Any], db_path: Optional[Path] = None) -> Dict[str, Any]:
    now = _utc_now_iso()
    reply_id = record.get("id") or f"NRP-{uuid.uuid4().hex[:8].upper()}"
    with get_conn(db_path) as conn:
        conn.execute(
            """
            INSERT INTO note_replies (id, note_id, author_member_id, author_name, content, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                reply_id,
                str(record["note_id"]),
                str(record["author_member_id"]),
                str(record["author_name"]),
                str(record["content"]).strip(),
                now,
            ),
        )
        row = conn.execute("SELECT * FROM note_replies WHERE id = ?", (reply_id,)).fetchone()
        return dict(row)


def list_note_replies(note_id: str, db_path: Optional[Path] = None) -> List[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM note_replies WHERE note_id = ? ORDER BY created_at ASC",
            (note_id,),
        ).fetchall()
        return [dict(r) for r in rows]


def _row_to_folder_share_link(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "token": row["token"],
        "source_type": row["source_type"],
        "source_id": row["source_id"],
        "source_name": row["source_name"],
        "share_mode": row["share_mode"],
        "owner_member_id": row["owner_member_id"],
        "owner_name": row["owner_name"],
        "is_active": bool(row["is_active"]),
        "created_at": row["created_at"],
    }


def insert_folder_share_link(record: Dict[str, Any], db_path: Optional[Path] = None) -> Dict[str, Any]:
    now = _utc_now_iso()
    link_id = record.get("id") or f"FSL-{uuid.uuid4().hex[:8].upper()}"
    token = record.get("token") or uuid.uuid4().hex[:16]
    with get_conn(db_path) as conn:
        conn.execute(
            """
            INSERT INTO folder_share_links (
                id, token, source_type, source_id, source_name,
                share_mode, owner_member_id, owner_name, is_active, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            """,
            (
                link_id,
                token,
                str(record["source_type"]).upper(),
                str(record["source_id"]),
                str(record["source_name"]),
                str(record.get("share_mode") or "VIEW_ONLY").upper(),
                str(record["owner_member_id"]),
                str(record["owner_name"]),
                now,
            ),
        )
        row = conn.execute("SELECT * FROM folder_share_links WHERE id = ?", (link_id,)).fetchone()
        return _row_to_folder_share_link(row)


def get_folder_share_link_by_token(token: str, db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    with get_conn(db_path) as conn:
        row = conn.execute(
            "SELECT * FROM folder_share_links WHERE token = ? AND is_active = 1",
            (token.strip(),),
        ).fetchone()
        return _row_to_folder_share_link(row) if row else None

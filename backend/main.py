"""
ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
FastAPI Production Backend (RBAC, Ownership Guard, Multi-Plot, Privacy & Issue Routing)
Run with: uvicorn backend.main:app --reload --port 8000
"""

import time
from datetime import date
from typing import Dict, List, Optional
from fastapi import FastAPI, Header, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware

from backend.schemas import (
    ActivityLogCreate,
    ActivityLogDeleteResponse,
    ActivityLogResponse,
    ActivityLogVisibilityUpdate,
    FarmPlotCreate,
    FarmPlotPrivacyUpdate,
    FarmPlotResponse,
    FarmPlotSizeManualUpdate,
    IssueReportCreate,
    IssueReportResponse,
)

app = FastAPI(
    title="ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9 API",
    version="2.2.0",
    description=(
        "REST API สำหรับจัดการพื้นที่เพาะปลูกหลายแปลง (Multi-Plot), "
        "ระบบปกป้องและตั้งค่าความเป็นส่วนตัวของบันทึกการทำนา, "
        "การแก้ไขขนาดแปลงนาแบบล็อกกรอบหมุด และการแยกแจ้งปัญหากลุ่ม/แอดมินพร้อมแนบแปลงนาต้นทาง"
    ),
)

NEXTJS_CORS_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8000",
    "*",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=NEXTJS_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory store pre-seeded for immediate execution with Next.js frontend (can be swapped with SQLAlchemy session)
PLOTS_DB: Dict[str, dict] = {
    "plot-01": {
        "id": "plot-01",
        "name": "แปลงที่ 1: แปลงต้นแบบประธานอานุก (ทุ่งล้อมเหนือ)",
        "member_id": "TL-PRE-01",
        "owner_name": "นายอานุก (ประธานกลุ่ม)",
        "owner_role": "ประธานกลุ่ม",
        "rice_variety": "RD43",
        "color": "#059669",
        "rai": 18,
        "ngan": 2,
        "wah": 0,
        "decimal_rai": 18.5,
        "area_sqm": 29600.0,
        "points": [[18.2360, 100.1875], [18.2382, 100.1875], [18.2382, 100.1908], [18.2360, 100.1908]],
        "lock_frame_on_manual_size": False,
        "manual_size_note": "",
        "history_visibility": "PUBLIC_ALL",
    },
    "plot-02": {
        "id": "plot-02",
        "name": "แปลงที่ 2: แปลงขยายพันธุ์ข้าวเหนียว กข6 (คลองชลประทาน)",
        "member_id": "TL-PRE-01",
        "owner_name": "นายอานุก (ประธานกลุ่ม)",
        "owner_role": "ประธานกลุ่ม",
        "rice_variety": "RD6",
        "color": "#2563eb",
        "rai": 12,
        "ngan": 1,
        "wah": 20,
        "decimal_rai": 12.3,
        "area_sqm": 19680.0,
        "points": [[18.2335, 100.1880], [18.2355, 100.1880], [18.2355, 100.1912], [18.2335, 100.1912]],
        "lock_frame_on_manual_size": True,
        "manual_size_note": "อ้างอิงขนาดตามโฉนดเลขที่ 4821 (ล็อกกรอบหมุดแผนที่คงเดิม)",
        "history_visibility": "SELECTIVE",
    },
    "plot-03": {
        "id": "plot-03",
        "name": "แปลงนาสมาชิก: แปลงข้าวหอมมะลิ 105 (ท้ายหมู่บ้าน ม.9)",
        "member_id": "TL-MEM-09",
        "owner_name": "นางสาวมะลิ บ้านทุ่งล้อม",
        "owner_role": "สมาชิกกลุ่ม",
        "rice_variety": "KDML105",
        "color": "#d97706",
        "rai": 9,
        "ngan": 0,
        "wah": 0,
        "decimal_rai": 9.0,
        "area_sqm": 14400.0,
        "points": [[18.2310, 100.1850], [18.2330, 100.1850], [18.2330, 100.1875], [18.2310, 100.1875]],
        "lock_frame_on_manual_size": False,
        "manual_size_note": "",
        "history_visibility": "PUBLIC_ALL",
    },
}

LOGS_DB: Dict[str, dict] = {
    "log-101": {
        "id": "log-101",
        "plot_id": "plot-01",
        "date": "2026-10-15",
        "stage": "ตรวจตัดพันธุ์ปน",
        "title": "เดินสำรวจและถอนพันธุ์ปน / ข้าวดีด (Roguing) รอบที่ 2",
        "note": "แปลงสะอาด ผ่านเกณฑ์เมล็ดพันธุ์บริสุทธิ์",
        "done": True,
        "is_public": True,
        "photo_url": "",
        "by": "นายอานุก (ประธานกลุ่ม)",
        "likes": 5,
    }
}

ISSUES_DB: Dict[str, dict] = {}


def verify_plot_ownership_or_admin(plot: dict, actor_role: str, actor_member_code: str) -> None:
    """
    ป้องกันไม่ให้เกษตรกรหรือสมาชิกคนอื่นมาแก้ไขบันทึกนาหรือแปลงนาของเรา
    อนุญาตเฉพาะเจ้าของแปลงนา (member_id ตรงกับ actor_member_code) หรือ ADMIN เท่านั้น
    """
    role_upper = (actor_role or "FARMER").upper()
    if role_upper == "ADMIN":
        return
    if plot.get("member_id") != actor_member_code:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="ปฏิเสธการเข้าถึง: ห้ามแก้ไขบันทึกการทำนาหรือการตั้งค่าแปลงนาของเกษตรกรท่านอื่น (อนุญาตเฉพาะเจ้าของแปลงและแอดมิน)",
        )


def can_actor_view_log(log_item: dict, plot: dict, actor_role: str, actor_member_code: str) -> bool:
    """
    ตรวจสอบสิทธิ์การเปิดดูบันทึกการทำนาตามโหมดความเป็นส่วนตัวที่เจ้าของแปลงตั้งไว้:
    - PUBLIC_ALL: ดูได้ทุกบันทึกที่ไม่ได้ถูกซ่อนรายชิ้น
    - SELECTIVE: ดูได้เฉพาะบันทึกที่เจ้าของเปิด is_public = True
    - PRIVATE_ALL: ปิดซ่อนทั้งหมด (ดูได้เฉพาะเจ้าของแปลงและแอดมิน)
    """
    if (actor_role or "").upper() == "ADMIN" or plot.get("member_id") == actor_member_code:
        return True
    vis = plot.get("history_visibility", "PUBLIC_ALL")
    if vis == "PRIVATE_ALL":
        return False
    if vis == "SELECTIVE":
        return bool(log_item.get("is_public", True))
    return bool(log_item.get("is_public", True))


@app.get("/health/live", tags=["System"])
def health_live() -> dict:
    return {"status": "ok", "service": "ban-thung-lom-m9-api", "version": "2.2.0"}


@app.get("/api/v1/plots", response_model=List[FarmPlotResponse], tags=["Farm Plots (Multi-Plot & GIS)"])
def list_farm_plots(member_id: Optional[str] = Query(default=None)) -> List[dict]:
    plots = list(PLOTS_DB.values())
    if member_id:
        plots = [p for p in plots if p["member_id"] == member_id]
    return plots


@app.post(
    "/api/v1/plots",
    response_model=FarmPlotResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Farm Plots (Multi-Plot & GIS)"],
)
def create_farm_plot(payload: FarmPlotCreate) -> dict:
    plot_id = f"plot-{int(time.time() * 1000)}"
    record = payload.model_dump()
    record["id"] = plot_id
    PLOTS_DB[plot_id] = record
    return record


@app.patch(
    "/api/v1/plots/{plot_id}/manual-size",
    response_model=FarmPlotResponse,
    tags=["Farm Plots (Multi-Plot & GIS)"],
)
def update_plot_manual_size(
    plot_id: str,
    payload: FarmPlotSizeManualUpdate,
    x_actor_role: str = Header(default="FARMER"),
    x_actor_member_code: str = Header(default="TL-PRE-01"),
) -> dict:
    """
    ปรับแก้ตัวเลขไร่-งาน-ตารางวา โดยสามารถล็อกกรอบหมุดบนแผนที่ไว้ตามเดิม (lock_frame_on_manual_size=True)
    เหมาะสำหรับกรณีปักหมุดคลาดเคลื่อนแต่ต้องการระบุตัวเลขตามเอกสารสิทธิ์/โฉนด
    """
    plot = PLOTS_DB.get(plot_id)
    if not plot:
        raise HTTPException(status_code=404, detail="ไม่พบข้อมูลแปลงนา")

    role_upper = (x_actor_role or "FARMER").upper()
    if role_upper == "FARMER" and plot["member_id"] != x_actor_member_code:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="เกษตรกรสามารถแก้ไขขนาดแปลงนาได้เฉพาะแปลงของตนเองเท่านั้น",
        )

    area_sqm = (payload.rai * 1600) + (payload.ngan * 400) + (payload.wah * 4)
    decimal_rai = round(area_sqm / 1600.0, 2)

    plot["rai"] = payload.rai
    plot["ngan"] = payload.ngan
    plot["wah"] = payload.wah
    plot["area_sqm"] = float(area_sqm)
    plot["decimal_rai"] = decimal_rai
    plot["lock_frame_on_manual_size"] = payload.lock_frame_on_manual_size
    plot["manual_size_note"] = payload.manual_size_note or ""
    # เมื่อ lock_frame_on_manual_size เป็น True พิกัด plot["points"] จะไม่ถูกย่อ/ขยายตามตัวเลข
    return plot


@app.patch(
    "/api/v1/plots/{plot_id}/privacy",
    response_model=FarmPlotResponse,
    tags=["Activity Logs & Privacy"],
)
def update_plot_history_privacy(
    plot_id: str,
    payload: FarmPlotPrivacyUpdate,
    x_actor_role: str = Header(default="FARMER"),
    x_actor_member_code: str = Header(default="TL-PRE-01"),
) -> dict:
    plot = PLOTS_DB.get(plot_id)
    if not plot:
        raise HTTPException(status_code=404, detail="ไม่พบข้อมูลแปลงนา")

    verify_plot_ownership_or_admin(plot, x_actor_role, x_actor_member_code)
    plot["history_visibility"] = payload.history_visibility
    return plot


@app.get(
    "/api/v1/logs",
    response_model=List[ActivityLogResponse],
    tags=["Activity Logs & Privacy"],
)
def list_activity_logs(
    plot_id: Optional[str] = Query(default=None),
    x_actor_role: str = Header(default="FARMER"),
    x_actor_member_code: str = Header(default="TL-PRE-01"),
) -> List[dict]:
    results = []
    for log_item in LOGS_DB.values():
        if plot_id and log_item["plot_id"] != plot_id:
            continue
        plot = PLOTS_DB.get(log_item["plot_id"], {})
        if can_actor_view_log(log_item, plot, x_actor_role, x_actor_member_code):
            results.append(log_item)
    return results


@app.post(
    "/api/v1/logs",
    response_model=ActivityLogResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Activity Logs & Privacy"],
)
def create_activity_log(
    payload: ActivityLogCreate,
    x_actor_role: str = Header(default="FARMER"),
    x_actor_member_code: str = Header(default="TL-PRE-01"),
    x_actor_name: str = Header(default="สมาชิกกลุ่มบ้านทุ่งล้อม ม.9"),
) -> dict:
    plot = PLOTS_DB.get(payload.plot_id)
    if not plot:
        raise HTTPException(status_code=404, detail="ไม่พบแปลงนาที่ระบุ")

    verify_plot_ownership_or_admin(plot, x_actor_role, x_actor_member_code)

    log_id = f"log-{int(time.time() * 1000)}"
    record = payload.model_dump()
    record["id"] = log_id
    record["by"] = x_actor_name
    record["likes"] = 0
    LOGS_DB[log_id] = record
    return record


@app.patch(
    "/api/v1/logs/{log_id}/visibility",
    response_model=ActivityLogResponse,
    tags=["Activity Logs & Privacy"],
)
def toggle_single_log_visibility(
    log_id: str,
    payload: ActivityLogVisibilityUpdate,
    x_actor_role: str = Header(default="FARMER"),
    x_actor_member_code: str = Header(default="TL-PRE-01"),
) -> dict:
    log_item = LOGS_DB.get(log_id)
    if not log_item:
        raise HTTPException(status_code=404, detail="ไม่พบรายการบันทึกการทำนา")

    plot = PLOTS_DB.get(log_item["plot_id"], {})
    verify_plot_ownership_or_admin(plot, x_actor_role, x_actor_member_code)
    log_item["is_public"] = payload.is_public
    return log_item


@app.delete(
    "/api/v1/logs/{log_id}",
    response_model=ActivityLogDeleteResponse,
    tags=["Activity Logs & Privacy"],
)
def delete_activity_log(
    log_id: str,
    x_actor_role: str = Header(default="FARMER"),
    x_actor_member_code: str = Header(default="TL-PRE-01"),
) -> dict:
    """
    ลบบันทึกกิจกรรมการทำนา โดยมี Ownership Guard (verify_plot_ownership_or_admin)
    ป้องกันไม่ให้เกษตรกรหรือสมาชิกท่านอื่นลบบันทึกการทำนาของเจ้าของแปลง
    """
    log_item = LOGS_DB.get(log_id)
    if not log_item:
        raise HTTPException(status_code=404, detail="ไม่พบรายการบันทึกการทำนาที่ต้องการลบ")

    plot = PLOTS_DB.get(log_item["plot_id"], {})
    verify_plot_ownership_or_admin(plot, x_actor_role, x_actor_member_code)

    deleted_plot_id = log_item["plot_id"]
    del LOGS_DB[log_id]
    return {
        "deleted": True,
        "log_id": log_id,
        "plot_id": deleted_plot_id,
        "message": "ลบบันทึกกิจกรรมการทำนาเรียบร้อยแล้ว",
    }


@app.post(
    "/api/v1/issues",
    response_model=IssueReportResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Dual Issue & System Feedback Routing"],
)
def create_issue_or_system_feedback(
    payload: IssueReportCreate,
    x_actor_name: str = Header(default="เกษตรกรกลุ่มบ้านทุ่งล้อม ม.9"),
) -> dict:
    """
    รองรับการแยกแจ้งปัญหา 2 ช่องทางพร้อมแนบแปลงนาต้นทาง (plot_id, plot_name):
    1. GROUP_ORG: แจ้งปัญหาการเพาะปลูกถึงกลุ่ม/องค์กร
    2. SYSTEM_ADMIN: แจ้งปัญหาระบบ หรือข้อเสนอแนะถึงแอดมิน
    """
    issue_id = f"iss-{int(time.time() * 1000)}"
    target_label = (
        "แจ้งปัญหาระบบ / ข้อเสนอแนะถึงแอดมิน"
        if payload.target_audience == "SYSTEM_ADMIN"
        else "แจ้งปัญหาแปลงนาถึงกลุ่มเมล็ดพันธุ์ข้าว"
    )
    record = payload.model_dump()
    record.update(
        {
            "id": issue_id,
            "owner_name": x_actor_name,
            "date": date.today().isoformat(),
            "target_label": target_label,
            "status": "กำลังติดตาม",
            "likes": 0,
        }
    )
    ISSUES_DB[issue_id] = record
    return record


@app.get(
    "/api/v1/issues",
    response_model=List[IssueReportResponse],
    tags=["Dual Issue & System Feedback Routing"],
)
def list_issues(target_audience: Optional[str] = Query(default=None)) -> List[dict]:
    items = list(ISSUES_DB.values())
    if target_audience and target_audience != "ALL":
        items = [i for i in items if i["target_audience"] == target_audience]
    return items

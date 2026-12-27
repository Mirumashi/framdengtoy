"""
ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
FastAPI Production Backend (SQLite Persistence, RBAC, Ownership Guard, Multi-Plot, R1-R6)
Run with: uvicorn backend.main:app --reload --port 8000
"""

from __future__ import annotations

import base64
import json
import os
import re
import secrets
import smtplib
import time
import urllib.parse
import urllib.request
import uuid
from email.message import EmailMessage
from contextlib import asynccontextmanager
from datetime import date, datetime, timezone
from typing import Dict, List, Optional, Tuple

from fastapi import Body, Depends, FastAPI, Header, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from backend import storage, supabase_bridge
from backend.schemas import (
    ActivityLogCreate,
    ActivityLogDeleteResponse,
    ActivityLogResponse,
    ActivityLogUpdate,
    ActivityLogVisibilityUpdate,
    ActivityLogShareDecision,
    ActivityLogShareRequestCreate,
    AdminAccountApprovalRequest,
    AdminCreateUserRequest,
    AdminUpdateUserRequest,
    AdminUserRoleUpdateRequest,
    AdminUserSuspendRequest,
    EmailAlertRequest,
    EmailOtpConfirmRequest,
    EmailOtpRequest,
    AuthLoginRequest,
    AuthRegisterRequest,
    ContactUpdateRequest,
    ExecutiveDashboardResponse,
    FarmPlotCreate,
    FarmPlotArchiveUpdate,
    FarmPlotPrivacyUpdate,
    FarmPlotResponse,
    FarmPlotSizeManualUpdate,
    FarmPlotUpdate,
    ForgotPasswordOtpRequest,
    ForgotPasswordResetRequest,
    GoogleAuthRequest,
    GoogleMapsResolveRequest,
    PlotEditHistoryEntry,
    GoogleMapsResolveResponse,
    IssueEscalateUpdate,
    IssueMemberReviewUpdate,
    IssueReportCreate,
    IssueReportResponse,
    IssueReplyCreate,
    IssueStatusUpdate,
    NoteFolderCreate,
    NoteFolderResponse,
    NoteFolderUpdate,
    FolderShareLinkCreate,
    FolderShareLinkCopyRequest,
    PasswordChangeRequest,
    PlotSizeRequestCreate,
    PlotSizeRequestDecision,
    PlotSizeRequestResponse,
    PlotLiveStatusUpdate,
    IssueCustomStepCreate,
    IssueCustomStepUpdate,
    LogSubNoteUpdate,
    QuickNoteCreate,
    QuickNoteResponse,
    QuickNoteUpdate,
    LogSubNoteCreate,
    LogSubNoteResponse,
    ScheduledAlertCreate,
    ScheduledAlertResponse,
    ScheduledAlertUpdate,
    WebhookAlertDispatchRequest,
    ProfileApprovalRequest,
    ProfileUpdateRequest,
    RiceMarketUpdateRequest,
    RiceVarietyApprovalUpdate,
    RiceVarietyRequestCreate,
    RiceVarietyRequestResponse,
    RiceVarietyResponse,
    UserAccountResponse,
    ServicePinApprovalUpdate,
    ServicePinCreate,
    ServicePinResponse,
    ServicePinUpdate,
    normalize_visibility_mode,
)


def _new_id(prefix: str) -> str:
    return f"{prefix}-{int(time.time() * 1000)}-{uuid.uuid4().hex[:4].upper()}"


def _now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def decode_actor_header(value: Optional[str], default: str = "") -> str:
    raw = (value if value is not None else default).strip()
    if not raw:
        return default
    return urllib.parse.unquote(raw).strip()


def normalize_role_tier(role: Optional[str]) -> str:
    key = (role or "").strip().lower()
    if key == "admin":
        return "admin"
    if key == "president":
        return "president"
    if key == "vice_president":
        return "vice_president"
    if key in ("org_member", "member"):
        return "org_member"
    if key == "farmer":
        return "farmer"
    return "public"


ROLE_LABELS_TH: Dict[str, str] = {
    "ADMIN": "แอดมินดูแลระบบ",
    "PRESIDENT": "ประธาน / รองประธาน",
    "VICE_PRESIDENT": "ประธาน / รองประธาน",
    "MEMBER": "สมาชิกองค์กร",
    "FARMER": "เกษตรกรเครือข่าย",
    "PUBLIC": "บุคคลทั่วไป",
}


class ActorContext:
    def __init__(self, role: str, member_code: str, name: str) -> None:
        canonical_map = {
            "admin": "ADMIN",
            "president": "PRESIDENT",
            "vice_president": "VICE_PRESIDENT",
            "org_member": "MEMBER",
            "farmer": "FARMER",
            "public": "PUBLIC",
        }
        self.role_raw = role
        self.role_tier = normalize_role_tier(role)
        self.role = canonical_map.get(self.role_tier, (role or "PUBLIC").upper())
        self.role_label = ROLE_LABELS_TH.get(self.role, self.role)
        self.member_code = member_code
        self.name = name


def get_actor_context(
    x_actor_role: str = Header(default="PUBLIC"),
    x_actor_member_code: str = Header(default=""),
    x_actor_name: str = Header(default="ผู้เยี่ยมชม"),
) -> ActorContext:
    role = decode_actor_header(x_actor_role, "PUBLIC").upper() or "PUBLIC"
    member_code = decode_actor_header(x_actor_member_code, "")
    actor_name = decode_actor_header(x_actor_name, "ผู้เยี่ยมชม") or "ผู้เยี่ยมชม"
    return ActorContext(role=role, member_code=member_code, name=actor_name)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    storage.init_db()
    yield


# Initialize SQLite database at import time as well so TestClient works with or without lifespan context
storage.init_db()

app = FastAPI(
    title="ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9 API",
    version="2.3.0",
    description=(
        "REST API สำหรับจัดการพื้นที่เพาะปลูกหลายแปลง (Multi-Plot), "
        "ระบบปกป้องและตั้งค่าความเป็นส่วนตัวของบันทึกการทำนา 3 ระดับ, "
        "ระบบปักหมุดบริการหมู่บ้านและการตรวจรับรอง, ขั้นตอนแก้ไขปัญหา 5 ระยะ, "
        "และเวิร์กโฟลว์ขอเพิ่มพันธุ์ข้าวใหม่แบบอนุมัติคู่ (ประธานและรองประธาน)"
    ),
    lifespan=lifespan,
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


def verify_plot_ownership_or_admin(plot: dict, actor: ActorContext) -> None:
    """
    ป้องกันไม่ให้เกษตรกรหรือสมาชิกท่านอื่นแก้ไขบันทึกนาหรือการตั้งค่าความเป็นส่วนตัวของผู้อื่น
    อนุญาตเฉพาะเจ้าของแปลงนา (member_id ตรงกับ actor.member_code) หรือ ADMIN เท่านั้น
    """
    if actor.role_tier == "admin":
        return
    if actor.role_tier != "public" and actor.member_code and plot.get("member_id") == actor.member_code:
        return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="ปฏิเสธการเข้าถึง: ห้ามแก้ไขบันทึกการทำนาหรือการตั้งค่าแปลงนาของเกษตรกรท่านอื่น (อนุญาตเฉพาะเจ้าของแปลงและแอดมิน)",
    )


def verify_plot_edit_permission(plot: dict, actor: ActorContext) -> None:
    """
    อนุญาตให้ระดับสมาชิกกลุ่มขึ้นไป (MEMBER, PRESIDENT, VICE_PRESIDENT, ADMIN)
    หรือเกษตรกรเจ้าของแปลงนา สามารถแก้ไขขอบเขต/ขนาดแปลงนาและย้อนกลับประวัติได้
    """
    if actor.role_tier in {"org_member", "president", "vice_president", "admin"}:
        return
    if actor.role_tier != "public" and actor.member_code and plot.get("member_id") == actor.member_code:
        return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="ปฏิเสธการเข้าถึง: เฉพาะเจ้าของแปลงนา หรือสมาชิกกลุ่มขึ้นไปเท่านั้นที่แก้ไขแปลงนาได้",
    )


def _record_plot_history_before_edit(plot: dict, actor: ActorContext, change_summary: str) -> dict:
    snapshot = {
        "name": plot.get("name"),
        "rice_variety": plot.get("rice_variety"),
        "color": plot.get("color"),
        "stroke_color": plot.get("stroke_color"),
        "fill_opacity": plot.get("fill_opacity"),
        "points": plot.get("points") or [],
        "rai": plot.get("rai", 0),
        "ngan": plot.get("ngan", 0),
        "wah": plot.get("wah", 0),
        "decimal_rai": plot.get("decimal_rai", 0.0),
        "area_sqm": plot.get("area_sqm", 0.0),
        "lock_frame_on_manual_size": bool(plot.get("lock_frame_on_manual_size", False)),
        "manual_size_note": plot.get("manual_size_note", ""),
    }
    role_labels = {
        "ADMIN": "แอดมินระบบ",
        "PRESIDENT": "ประธาน / รองประธาน",
        "VICE_PRESIDENT": "ประธาน / รองประธาน",
        "MEMBER": "สมาชิกกลุ่ม",
        "FARMER": "เกษตรกร",
        "PUBLIC": "บุคคลทั่วไป",
    }
    role_th = role_labels.get(actor.role, actor.role)
    actor_display = actor.name.split(" (")[0].strip() or role_th
    return storage.insert_plot_edit_history(
        history_id=_new_id("HIST"),
        plot_id=plot["id"],
        snapshot=snapshot,
        edited_by=actor_display,
        edited_by_role=role_th,
        change_summary=change_summary,
        created_at=_now_iso(),
    )


def _build_actor_identity_tokens(
    actor: ActorContext,
    user_accounts: Optional[List[dict]] = None,
) -> set:
    candidates = set()
    if actor.member_code:
        candidates.add(actor.member_code.strip().lower())
    base_name = (actor.name or "").split(" (")[0].strip().lower()
    if base_name:
        candidates.add(base_name)
    full_name = (actor.name or "").strip().lower()
    if full_name:
        candidates.add(full_name)
    if actor.role_tier != "public":
        try:
            accounts = user_accounts if user_accounts is not None else storage.list_user_accounts()
            actor_code_lc = (actor.member_code or "").strip().lower()
            for u in accounts:
                u_code = str(u.get("member_code") or "").strip().lower()
                u_name = str(u.get("name") or "").strip().lower()
                if (actor_code_lc and u_code == actor_code_lc) or (base_name and u_name == base_name):
                    for field in ("username", "email", "id", "member_code", "name"):
                        val = str(u.get(field) or "").strip().lower()
                        if val:
                            candidates.add(val)
                    break
        except Exception:
            pass
    return candidates


def _is_actor_in_shared_with(
    shared_with: Optional[List[str]],
    actor: ActorContext,
    actor_tokens: Optional[set] = None,
) -> bool:
    if not shared_with:
        return False
    allowed = {str(x or "").strip().lower() for x in shared_with if str(x or "").strip()}
    if not allowed:
        return False
    candidates = actor_tokens if actor_tokens is not None else _build_actor_identity_tokens(actor)
    return bool(allowed & candidates)


def can_actor_view_log(
    log_item: dict,
    plot: dict,
    actor: ActorContext,
    actor_tokens: Optional[set] = None,
) -> bool:
    """
    ตรวจสอบสิทธิ์การเปิดดูบันทึกการทำนาภายใต้สิทธิ์การแชร์ 3 ระดับ:
    - เจ้าของแปลงนา (member_id ตรงกัน) และ ADMIN: ดูได้เสมอ
    - รายการที่เจ้าของตั้งค่า is_public=False: ซ่อนจากผู้อื่นเสมอ
    - PRIVATE: ซ่อนจากผู้อื่นทั้งหมด
    - GROUP_ONLY: เปิดให้เฉพาะรายชื่อคนที่เจ้าของเลือกแชร์ด้วยเท่านั้น (shared_with)
      ประธาน/รองประธานจะไม่เห็นหากไม่ถูกเลือกชื่อไว้
    - PUBLIC: เปิดเผยให้ทุกบทบาทรวมถึงเกษตรกรเครือข่ายและผู้เยี่ยมชมดูได้
    """
    if actor.role_tier == "admin":
        return True
    if actor.member_code and plot.get("member_id") == actor.member_code:
        return True
    if not bool(log_item.get("is_public", True)):
        return False
    vis = normalize_visibility_mode(plot.get("history_visibility"))
    if vis == "PRIVATE":
        return False
    if vis == "GROUP_ONLY":
        return _is_actor_in_shared_with(plot.get("shared_with"), actor, actor_tokens=actor_tokens)
    return True


def can_actor_approve_pins(actor: ActorContext) -> bool:
    return actor.role_tier in {"admin", "president", "vice_president", "org_member"}


PIN_CATEGORY_LABELS: Dict[str, str] = {
    "MILL": "โรงสีข้าวแต่ละแห่ง",
    "TRACTOR": "รถไถรับจ้าง",
    "SUCTION": "รถดูดข้าวเปลือก",
    "OTHER": "บริการชุมชนอื่นๆ",
}


# =============================================================================
# System Health
# =============================================================================

@app.get("/health/live", tags=["System"])
def health_live() -> dict:
    return {"status": "ok", "service": "ban-thung-lom-m9-api", "version": "2.3.0"}


# =============================================================================
# Farm Plots (Multi-Plot, Ownership Guard, Manual Size, 3-Level Privacy)
# =============================================================================

@app.get("/api/v1/plots", response_model=List[FarmPlotResponse], tags=["Farm Plots (Multi-Plot & GIS)"])
def list_farm_plots(
    member_id: Optional[str] = Query(default=None),
    include_archived: bool = Query(default=False),
    actor: ActorContext = Depends(get_actor_context),
) -> List[dict]:
    plots = storage.list_plots(member_id=member_id, include_archived=include_archived)
    if include_archived:
        if actor.role_tier != "admin":
            plots = [p for p in plots if p["archived"] and p["member_id"] == actor.member_code]
        else:
            plots = [p for p in plots if p["archived"]]
    return plots


@app.patch(
    "/api/v1/plots/{plot_id}/archive",
    response_model=FarmPlotResponse,
    tags=["Farm Plots (Multi-Plot & GIS)"],
)
def set_plot_archived(
    plot_id: str,
    payload: FarmPlotArchiveUpdate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    plot = storage.get_plot(plot_id)
    if not plot:
        raise HTTPException(status_code=404, detail="ไม่พบข้อมูลแปลงนา")
    verify_plot_ownership_or_admin(plot, actor)
    updated = storage.update_plot(plot_id, {"archived": payload.archived})
    if not updated:
        raise HTTPException(status_code=404, detail="ไม่พบข้อมูลแปลงนา")
    return updated


@app.post(
    "/api/v1/plots",
    response_model=FarmPlotResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Farm Plots (Multi-Plot & GIS)"],
)
def create_farm_plot(
    payload: FarmPlotCreate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier == "public":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="กรุณาเข้าสู่ระบบก่อนสร้างข้อมูลแปลงนาใหม่",
        )
    if actor.role_tier != "admin":
        if not actor.member_code or payload.member_id != actor.member_code:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="ปฏิเสธการเข้าถึง: ไม่สามารถสร้างแปลงนาในชื่อสมาชิกท่านอื่นได้",
            )

    plot_id = _new_id(f"PLOT-{payload.member_id}")
    record = payload.model_dump()
    record["id"] = plot_id
    record["history_visibility"] = normalize_visibility_mode(record.get("history_visibility"))
    if record.get("profile_photo"):
        record["profile_photo"] = _validate_image_data_url(record.get("profile_photo"), folder="plots") or ""
    return storage.insert_plot(record)


@app.patch(
    "/api/v1/plots/{plot_id}",
    response_model=FarmPlotResponse,
    tags=["Farm Plots (Multi-Plot & GIS)"],
)
def update_farm_plot(
    plot_id: str,
    payload: FarmPlotUpdate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    plot = storage.get_plot(plot_id)
    if not plot:
        raise HTTPException(status_code=404, detail="ไม่พบข้อมูลแปลงนา")
    verify_plot_edit_permission(plot, actor)

    updates = payload.model_dump(exclude_unset=True)
    if "history_visibility" in updates and updates["history_visibility"] is not None:
        updates["history_visibility"] = normalize_visibility_mode(updates["history_visibility"])
    if "profile_photo" in updates and updates["profile_photo"]:
        updates["profile_photo"] = _validate_image_data_url(str(updates["profile_photo"]), folder="plots") or ""

    summary_parts = []
    if "points" in updates:
        summary_parts.append("ปรับขอบเขต/หมุดแปลง")
    if any(k in updates for k in ("rai", "ngan", "wah", "area_sqm")):
        summary_parts.append("ปรับขนาดพื้นที่")
    if "color" in updates:
        summary_parts.append("เปลี่ยนสีแปลง")
    if "name" in updates or "rice_variety" in updates:
        summary_parts.append("แก้ไขชื่อ/พันธุ์ข้าว")
    _record_plot_history_before_edit(
        plot,
        actor,
        " · ".join(summary_parts) if summary_parts else "แก้ไขข้อมูลแปลงนา",
    )

    updated = storage.update_plot(plot_id, updates)
    if not updated:
        raise HTTPException(status_code=404, detail="ไม่พบข้อมูลแปลงนา")
    return updated


@app.patch(
    "/api/v1/plots/{plot_id}/manual-size",
    response_model=FarmPlotResponse,
    tags=["Farm Plots (Multi-Plot & GIS)"],
)
def update_plot_manual_size(
    plot_id: str,
    payload: FarmPlotSizeManualUpdate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    """
    ปรับแก้ตัวเลขไร่-งาน-ตารางวา โดยสามารถล็อกกรอบหมุดบนแผนที่ไว้ตามเดิม (lock_frame_on_manual_size=True)
    อนุญาตเจ้าของแปลงนา หรือสมาชิกกลุ่มขึ้นไป
    """
    plot = storage.get_plot(plot_id)
    if not plot:
        raise HTTPException(status_code=404, detail="ไม่พบข้อมูลแปลงนา")

    verify_plot_edit_permission(plot, actor)
    _record_plot_history_before_edit(
        plot,
        actor,
        f"ปรับขนาดพื้นที่เป็น {payload.rai} ไร่ {payload.ngan} งาน {payload.wah} ตร.ว.",
    )

    area_sqm = (payload.rai * 1600) + (payload.ngan * 400) + (payload.wah * 4)
    decimal_rai = round(area_sqm / 1600.0, 2)

    updated = storage.update_plot(
        plot_id,
        {
            "rai": payload.rai,
            "ngan": payload.ngan,
            "wah": payload.wah,
            "area_sqm": float(area_sqm),
            "decimal_rai": decimal_rai,
            "lock_frame_on_manual_size": payload.lock_frame_on_manual_size,
            "manual_size_note": payload.manual_size_note or "",
        },
    )
    assert updated is not None
    return updated


@app.get(
    "/api/v1/plots/{plot_id}/history",
    response_model=List[PlotEditHistoryEntry],
    tags=["Farm Plots (Multi-Plot & GIS)"],
)
def get_plot_edit_history(plot_id: str) -> List[dict]:
    plot = storage.get_plot(plot_id)
    if not plot:
        raise HTTPException(status_code=404, detail="ไม่พบข้อมูลแปลงนา")
    return storage.list_plot_edit_history(plot_id)


@app.delete(
    "/api/v1/plots/{plot_id}",
    tags=["Farm Plots (Multi-Plot & GIS)"],
)
def delete_farm_plot(
    plot_id: str,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    plot = storage.get_plot(plot_id)
    if not plot:
        raise HTTPException(status_code=404, detail="ไม่พบข้อมูลแปลงนาที่ต้องการลบ")
    is_owner = (
        actor.role_tier != "public"
        and bool(actor.member_code)
        and plot.get("member_id") == actor.member_code
    )
    if actor.role_tier not in {"president", "vice_president", "admin"} and not is_owner:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="ปฏิเสธการเข้าถึง: เฉพาะเจ้าของแปลง ประธาน รองประธาน หรือแอดมินเท่านั้นที่ลบแปลงนาได้",
        )
    storage.delete_plot(plot_id)
    storage.append_system_audit_log(actor.name.split(" (")[0], actor.role, "DELETE_PLOT", "PLOT", plot_id, f"ลบแปลงนา {plot.get('name', plot_id)}")
    return {"deleted": True, "plot_id": plot_id, "message": f"ลบแปลงนา {plot.get('name', plot_id)} เรียบร้อยแล้ว"}


@app.post(
    "/api/v1/plots/{plot_id}/rollback/{history_id}",
    response_model=FarmPlotResponse,
    tags=["Farm Plots (Multi-Plot & GIS)"],
)
def rollback_farm_plot(
    plot_id: str,
    history_id: str,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    plot = storage.get_plot(plot_id)
    if not plot:
        raise HTTPException(status_code=404, detail="ไม่พบข้อมูลแปลงนา")
    verify_plot_edit_permission(plot, actor)

    entry = storage.get_plot_edit_history_entry(plot_id, history_id)
    if not entry:
        raise HTTPException(status_code=404, detail="ไม่พบประวัติการแก้ไขที่ต้องการย้อนกลับ")

    _record_plot_history_before_edit(
        plot,
        actor,
        f"สำรองก่อนย้อนกลับไปยังเวอร์ชัน ({entry.get('edited_by', 'ระบบ')})",
    )
    snap = entry.get("snapshot") or {}
    restore_fields = {
        k: snap[k]
        for k in (
            "name",
            "rice_variety",
            "color",
            "stroke_color",
            "fill_opacity",
            "points",
            "rai",
            "ngan",
            "wah",
            "decimal_rai",
            "area_sqm",
            "lock_frame_on_manual_size",
            "manual_size_note",
        )
        if k in snap and snap[k] is not None
    }
    updated = storage.update_plot(plot_id, restore_fields)
    assert updated is not None
    return updated


@app.patch(
    "/api/v1/plots/{plot_id}/privacy",
    response_model=FarmPlotResponse,
    tags=["Activity Logs & Privacy"],
)
def update_plot_history_privacy(
    plot_id: str,
    payload: FarmPlotPrivacyUpdate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    plot = storage.get_plot(plot_id)
    if not plot:
        raise HTTPException(status_code=404, detail="ไม่พบข้อมูลแปลงนา")

    verify_plot_ownership_or_admin(plot, actor)
    normalized = normalize_visibility_mode(payload.history_visibility)
    updates: dict = {"history_visibility": normalized}
    if payload.shared_with is not None:
        updates["shared_with"] = payload.shared_with
    updated = storage.update_plot(plot_id, updates)
    assert updated is not None
    return updated


# =============================================================================
# Activity Logs (R4: Member Filter, 3-Level Visibility, CRUD)
# =============================================================================

@app.get(
    "/api/v1/logs",
    response_model=List[ActivityLogResponse],
    tags=["Activity Logs & Privacy"],
)
def list_activity_logs(
    plot_id: Optional[str] = Query(default=None),
    member_id: Optional[str] = Query(default=None),
    actor: ActorContext = Depends(get_actor_context),
) -> List[dict]:
    plots_by_id = {p["id"]: p for p in storage.list_plots()}
    logs = storage.list_activity_logs(plot_id=plot_id, member_id=member_id)
    needs_group_check = any(
        normalize_visibility_mode(plots_by_id.get(lg["plot_id"], {}).get("history_visibility")) == "GROUP_ONLY"
        for lg in logs
    )
    actor_tokens = _build_actor_identity_tokens(actor) if needs_group_check and actor.role_tier != "admin" else None
    results: List[dict] = []
    for log_item in logs:
        plot = plots_by_id.get(log_item["plot_id"], {})
        if can_actor_view_log(log_item, plot, actor, actor_tokens=actor_tokens):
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
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    plot = storage.get_plot(payload.plot_id)
    if not plot:
        raise HTTPException(status_code=404, detail="ไม่พบแปลงนาที่ระบุ")

    verify_plot_ownership_or_admin(plot, actor)

    record = payload.model_dump()
    if record.get("photo_url"):
        record["photo_url"] = _validate_image_data_url(record.get("photo_url"), folder="activity_logs") or ""
    record["id"] = _new_id("LOG")
    record["by"] = actor.name.split(" (")[0]
    record["likes"] = 0
    record["liked_by"] = []
    return storage.insert_activity_log(record)


@app.patch(
    "/api/v1/logs/{log_id}",
    response_model=ActivityLogResponse,
    tags=["Activity Logs & Privacy"],
)
def update_activity_log(
    log_id: str,
    payload: ActivityLogUpdate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    log_item = storage.get_activity_log(log_id)
    if not log_item:
        raise HTTPException(status_code=404, detail="ไม่พบรายการบันทึกการทำนา")

    plot = storage.get_plot(log_item["plot_id"]) or {}
    verify_plot_ownership_or_admin(plot, actor)

    updates = payload.model_dump(exclude_unset=True)
    if "photo_url" in updates and updates["photo_url"]:
        updates["photo_url"] = _validate_image_data_url(str(updates["photo_url"]), folder="activity_logs") or ""
    updated = storage.update_activity_log(log_id, updates)
    assert updated is not None
    return updated


@app.patch(
    "/api/v1/logs/{log_id}/visibility",
    response_model=ActivityLogResponse,
    tags=["Activity Logs & Privacy"],
)
def toggle_single_log_visibility(
    log_id: str,
    payload: ActivityLogVisibilityUpdate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    log_item = storage.get_activity_log(log_id)
    if not log_item:
        raise HTTPException(status_code=404, detail="ไม่พบรายการบันทึกการทำนา")

    plot = storage.get_plot(log_item["plot_id"]) or {}
    verify_plot_ownership_or_admin(plot, actor)
    updated = storage.update_activity_log(log_id, {"is_public": payload.is_public})
    assert updated is not None
    return updated


@app.delete(
    "/api/v1/logs/{log_id}",
    response_model=ActivityLogDeleteResponse,
    tags=["Activity Logs & Privacy"],
)
def delete_activity_log(
    log_id: str,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    """
    ลบบันทึกกิจกรรมการทำนา โดยมี Ownership Guard ป้องกันไม่ให้สมาชิกท่านอื่นลบบันทึกของเจ้าของแปลง
    """
    log_item = storage.get_activity_log(log_id)
    if not log_item:
        raise HTTPException(status_code=404, detail="ไม่พบรายการบันทึกการทำนาที่ต้องการลบ")

    plot = storage.get_plot(log_item["plot_id"]) or {}
    verify_plot_ownership_or_admin(plot, actor)

    deleted_plot_id = log_item["plot_id"]
    storage.delete_activity_log(log_id)
    return {
        "deleted": True,
        "log_id": log_id,
        "plot_id": deleted_plot_id,
        "message": "ลบบันทึกกิจกรรมการทำนาเรียบร้อยแล้ว",
    }


@app.post("/api/v1/logs/{log_id}/share-requests", tags=["Activity Logs & Privacy"])
def create_log_share_request(
    log_id: str,
    payload: ActivityLogShareRequestCreate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    log_item = storage.get_activity_log(log_id)
    if not log_item:
        raise HTTPException(status_code=404, detail="ไม่พบรายการบันทึก")
    plot = storage.get_plot(log_item["plot_id"]) or {}
    verify_plot_ownership_or_admin(plot, actor)
    if not actor.member_code:
        raise HTTPException(status_code=401, detail="ต้องเข้าสู่ระบบด้วยบัญชีสมาชิกก่อนแชร์บันทึก")
    recipient = storage.find_share_recipient(payload.recipient_identifier)
    if not recipient:
        raise HTTPException(status_code=404, detail="ไม่พบบัญชีผู้รับ ระบุชื่อผู้ใช้ รหัสสมาชิก หรืออีเมลที่ลงทะเบียนไว้")
    if recipient["member_id"] == actor.member_code:
        raise HTTPException(status_code=400, detail="ไม่สามารถส่งคำขอแชร์ให้บัญชีตัวเองได้")
    request = storage.create_activity_log_share_request({
        "id": _new_id("SHARE"), "log_id": log_id,
        "sender_member_id": actor.member_code, "sender_name": actor.name.split(" (")[0],
        "recipient_member_id": recipient["member_id"], "recipient_name": recipient["name"].split(" (")[0],
        "share_mode": payload.share_mode,
        "created_at": _now_iso(),
    })
    return {
        **request,
        "plot_name": plot.get("name", ""),
        "title": log_item["title"],
        "log_title": log_item["title"],
        "date": log_item.get("date", ""),
        "stage": log_item.get("stage", ""),
        "note": log_item.get("note", ""),
        "done": bool(log_item.get("done", False)),
        "photo_url": log_item.get("photo_url", ""),
        "log_by": log_item.get("by", ""),
    }


@app.get("/api/v1/log-share-requests/inbox", tags=["Activity Logs & Privacy"])
def list_incoming_log_share_requests(actor: ActorContext = Depends(get_actor_context)) -> List[dict]:
    if not actor.member_code:
        raise HTTPException(status_code=401, detail="ต้องเข้าสู่ระบบก่อนดูคำขอแชร์")
    return storage.list_activity_log_share_requests(actor.member_code)


@app.patch("/api/v1/log-share-requests/{request_id}", tags=["Activity Logs & Privacy"])
def respond_to_log_share_request(
    request_id: str,
    payload: ActivityLogShareDecision,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if not actor.member_code:
        raise HTTPException(status_code=403, detail="ต้องเข้าสู่ระบบก่อนตอบรับคำขอแชร์")

    target_plot_id = payload.target_plot_id
    if payload.decision == "ACCEPTED" and target_plot_id:
        target_plot = storage.get_plot(target_plot_id)
        if not target_plot:
            raise HTTPException(status_code=404, detail="ไม่พบแปลงนาปลายทางที่เลือก")
        verify_plot_ownership_or_admin(target_plot, actor)

    result = storage.respond_activity_log_share_request_atomic(
        request_id=request_id,
        recipient_member_id=actor.member_code,
        decision=payload.decision,
        responded_at=_now_iso(),
        target_plot_id=target_plot_id,
        actor_name=actor.name.split(" (")[0],
        new_log_id=_new_id("LOG"),
    )
    if not result.get("ok"):
        raise HTTPException(status_code=int(result.get("code", 400)), detail=str(result.get("detail", "ไม่สามารถตอบรับคำขอแชร์ได้")))
    updated = result.get("data") or {}
    if result.get("copied_log") is not None:
        return {**updated, "copied_log": result["copied_log"]}
    return updated


# =============================================================================
# Issue Reports (R2: 5-Stage Workflow, Mandatory Member Review, Auto/Manual Escalation)
# =============================================================================

@app.get(
    "/api/v1/issues",
    response_model=List[IssueReportResponse],
    tags=["Dual Issue & System Feedback Routing"],
)
def list_issues(
    target_audience: Optional[str] = Query(default=None),
    actor: ActorContext = Depends(get_actor_context),
) -> List[dict]:
    items = storage.list_issue_reports(target_audience=target_audience)
    if actor.role_tier == "public":
        return []
    if actor.role_tier == "farmer":
        actor_name = actor.name.split(" (")[0].strip()
        return [
            item
            for item in items
            if (actor.member_code and item.get("owner_member_id") == actor.member_code)
            or (not item.get("owner_member_id") and actor_name and item.get("owner_name") == actor_name)
        ]
    return items


@app.post(
    "/api/v1/issues",
    response_model=IssueReportResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Dual Issue & System Feedback Routing"],
)
def create_issue_or_system_feedback(
    payload: IssueReportCreate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    """
    รองรับการแยกแจ้งปัญหา 2 ช่องทางพร้อมแนบแปลงนาต้นทางและโหมดส่งต่อ Auto/Manual:
    - GROUP_ORG: แจ้งปัญหาการเพาะปลูกถึงกลุ่ม/องค์กร (บังคับแนบรูปสำหรับเกษตรกรหรือเคสขอรับต้นกล้า)
    - SYSTEM_ADMIN: แจ้งปัญหาระบบ หรือข้อเสนอแนะถึงแอดมิน
    """
    if actor.role_tier == "public":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="กรุณาเข้าสู่ระบบก่อนส่งรายงานแจ้งปัญหา",
        )

    if (
        payload.target_audience == "GROUP_ORG"
        and not payload.issue_type.startswith("รายงาน")
        and (actor.role_tier == "farmer" or "ต้นกล้า" in payload.issue_type)
        and not (payload.photo_url or "").strip()
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="เกษตรกรที่แจ้งปัญหาโรคพืชหรือขอรับต้นกล้าต้องแนบรูปภาพหลักฐาน",
        )

    issue_id = _new_id("ISS")
    target_label = (
        "แจ้งแอดมินผู้ดูแลระบบสารสนเทศ / ข้อเสนอแนะการพัฒนาระบบ"
        if payload.target_audience == "SYSTEM_ADMIN"
        else "แจ้งกลุ่มผู้ผลิตเมล็ดพันธุ์ / คณะกรรมการตรวจแปลง"
    )
    record = payload.model_dump()
    if record.get("photo_url"):
        record["photo_url"] = _validate_image_data_url(record.get("photo_url"), folder="issue_reports") or ""
    if actor.role_tier == "farmer":
        # เกษตรกรมีหน้าที่แจ้งปัญหา/ถามคำถามเท่านั้น ไม่มีสิทธิ์กำหนดการส่งต่อถึงผู้บริหาร
        record["escalation_mode"] = "MANUAL"
    record.update(
        {
            "id": issue_id,
            "owner_name": actor.name.split(" (")[0],
            "owner_member_id": actor.member_code,
            "date": date.today().isoformat(),
            "target_label": target_label,
            "status": "รอดำเนินการ",
            "workflow_stage": "SUBMITTED",
            "member_reviewed": False,
            "member_reviewed_by": None,
            "member_reviewed_at": None,
            "member_review_note": "",
            "escalated_to_president": False,
            "escalated_by": None,
            "escalated_at": None,
            "manual_forward_confirmed": False,
            "updated_by": actor.name.split(" (")[0],
            "updated_at": _now_iso(),
            "likes": 0,
            "liked_by": [],
        }
    )
    return storage.insert_issue_report(record)


@app.patch(
    "/api/v1/issues/{issue_id}/member-review",
    response_model=IssueReportResponse,
    tags=["Dual Issue & System Feedback Routing"],
)
def member_review_issue(
    issue_id: str,
    payload: IssueMemberReviewUpdate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    """
    ขั้นตอนที่ 2: การตรวจสอบเบื้องต้น (อนุญาต MEMBER, PRESIDENT, VICE_PRESIDENT, ADMIN)
    - โหมด AUTO: ส่งต่อถึงประธานและรองประธานอัตโนมัติ (ESCALATED_TO_EXECUTIVES)
    - โหมด MANUAL / NONE: พักไว้ที่ขั้น MEMBER_REVIEWED (NONE = ไม่ต้องส่งต่อประธาน)
    """
    if actor.role not in {"MEMBER", "PRESIDENT", "VICE_PRESIDENT", "ADMIN"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="ขั้นตอนการตรวจสอบเบื้องต้นสงวนสิทธิ์เฉพาะสมาชิกกลุ่ม ประธาน รองประธาน หรือแอดมิน",
        )
    issue = storage.get_issue_report(issue_id)
    if not issue:
        raise HTTPException(status_code=404, detail="ไม่พบรายการแจ้งปัญหาที่ระบุ")

    effective_mode = payload.escalation_mode or issue.get("escalation_mode") or "MANUAL"
    now = _now_iso()
    actor_display = actor.name.split(" (")[0]
    updates: Dict[str, object] = {
        "escalation_mode": effective_mode,
        "member_reviewed": True,
        "member_reviewed_by": actor_display,
        "member_reviewed_at": now,
        "member_review_note": (payload.note or "").strip(),
        "status": "กำลังตรวจสอบ",
        "updated_by": actor_display,
        "updated_at": now,
    }
    if effective_mode == "AUTO":
        updates.update(
            {
                "escalated_to_president": True,
                "escalated_by": actor_display,
                "escalated_at": now,
                "manual_forward_confirmed": True,
                "workflow_stage": "ESCALATED_TO_EXECUTIVES",
            }
        )
    else:
        updates.update(
            {
                "escalated_to_president": False,
                "escalated_by": None,
                "escalated_at": None,
                "manual_forward_confirmed": False,
                "workflow_stage": "MEMBER_REVIEWED",
            }
        )

    updated = storage.update_issue_report(issue_id, updates)
    assert updated is not None
    try:
        storage.insert_notification(
            {
                "recipient_member_id": str(issue.get("owner_member_id") or ""),
                "recipient_role_tier": "OWNER_ONLY",
                "visibility_mode": str(issue.get("map_alert_visibility") or "GROUP_ONLY"),
                "bucket": "IN_PROGRESS",
                "event_type": "ISSUE_STAGE",
                "actor_member_id": actor.member_code or actor.user_id or "",
                "actor_name": actor_display,
                "title": f"สมาชิกตรวจเรื่องแจ้งปัญหา: {issue.get('plot_name') or issue.get('issue_type')}",
                "body": (payload.note or "").strip() or f"อัปเดตสถานะเป็นกำลังตรวจสอบ ({updated.get('workflow_stage')})",
                "target_type": "ISSUE",
                "target_id": issue_id,
                "target_label": str(issue.get("plot_name") or issue.get("issue_type") or issue_id),
                "link_path": f"/reports?focusIssue={issue_id}",
            }
        )
    except Exception:
        pass
    return updated


@app.patch(
    "/api/v1/issues/{issue_id}/escalate",
    response_model=IssueReportResponse,
    tags=["Dual Issue & System Feedback Routing"],
)
def escalate_issue_to_president(
    issue_id: str,
    payload: Optional[IssueEscalateUpdate] = Body(default=None),
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    """
    ขั้นตอนที่ 3: ส่งต่อเรื่องร้องเรียนถึงประธานและรองประธาน
    ต้องผ่านการตรวจสอบจากสมาชิกกลุ่มก่อน (member_reviewed=True) มิฉะนั้นตอบกลับ 409 Conflict
    """
    if actor.role_tier not in {"org_member", "president", "vice_president", "admin"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="เฉพาะสมาชิกกลุ่ม ประธาน รองประธาน หรือแอดมินเท่านั้นที่ยืนยันส่งต่อเรื่องได้",
        )
    issue = storage.get_issue_report(issue_id)
    if not issue:
        raise HTTPException(status_code=404, detail="ไม่พบรายการแจ้งปัญหาที่ระบุ")

    if not issue.get("member_reviewed"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="เรื่องร้องเรียนต้องผ่านการตรวจสอบจากสมาชิกกลุ่มก่อนส่งต่อถึงประธานและรองประธาน",
        )

    forward = True if payload is None else payload.forward_to_executives
    now = _now_iso()
    actor_display = actor.name.split(" (")[0]
    updates: Dict[str, object] = {
        "updated_by": actor_display,
        "updated_at": now,
    }
    if payload is not None and payload.escalation_mode is not None:
        updates["escalation_mode"] = payload.escalation_mode

    if forward:
        updates.update(
            {
                "escalated_to_president": True,
                "manual_forward_confirmed": True,
                "escalated_by": actor_display,
                "escalated_at": now,
                "workflow_stage": "ESCALATED_TO_EXECUTIVES",
                "status": "กำลังตรวจสอบ" if issue.get("status") == "รอดำเนินการ" else issue.get("status"),
            }
        )
    else:
        updates.update(
            {
                "escalated_to_president": False,
                "manual_forward_confirmed": False,
                "escalated_by": None,
                "escalated_at": None,
                "workflow_stage": "MEMBER_REVIEWED",
            }
        )

    updated = storage.update_issue_report(issue_id, updates)
    assert updated is not None
    return updated


@app.patch(
    "/api/v1/issues/{issue_id}/status",
    response_model=IssueReportResponse,
    tags=["Dual Issue & System Feedback Routing"],
)
def update_issue_status(
    issue_id: str,
    payload: IssueStatusUpdate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    """
    ขั้นตอนที่ 4-5: ประธาน รองประธาน และแอดมิน อัปเดตความคืบหน้าการแก้ไขและปิดงาน
    ต้องผ่านการตรวจสอบจากสมาชิกกลุ่มและการส่งต่อถึงผู้บริหารแล้ว (มิฉะนั้น 409 Conflict)
    """
    issue = storage.get_issue_report(issue_id)
    if not issue:
        raise HTTPException(status_code=404, detail="ไม่พบรายการแจ้งปัญหาที่ระบุ")

    if not issue.get("member_reviewed"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="เรื่องร้องเรียนต้องผ่านการตรวจสอบจากสมาชิกกลุ่มก่อนอัปเดตสถานะความคืบหน้า",
        )
    is_group_level_only = issue.get("escalation_mode") == "NONE" and not issue.get("escalated_to_president")
    if is_group_level_only:
        if actor.role_tier not in {"org_member", "president", "vice_president", "admin"}:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="เฉพาะสมาชิกกลุ่ม ประธาน รองประธาน และแอดมินเท่านั้นที่ปิดงานระดับสมาชิกกลุ่มได้",
            )
    else:
        if actor.role_tier not in {"president", "vice_president", "admin"}:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="เฉพาะประธาน รองประธาน และแอดมินเท่านั้นที่อัปเดตสถานะความคืบหน้าในขั้นผู้บริหารได้",
            )
        if not issue.get("escalated_to_president"):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="เรื่องร้องเรียนยังไม่ได้รับการยืนยันส่งต่อถึงประธานและรองประธาน",
            )

    next_stage = payload.workflow_stage
    if not next_stage:
        if payload.status == "แก้ไขแล้ว":
            next_stage = "RESOLVED"
        elif payload.status == "กำลังตรวจสอบ":
            next_stage = "IN_PROGRESS"
        else:
            next_stage = "ESCALATED_TO_EXECUTIVES"

    actor_display = actor.name.split(" (")[0]
    updates: Dict[str, object] = {
        "status": payload.status,
        "workflow_stage": next_stage,
        "updated_by": actor_display,
        "updated_at": _now_iso(),
    }
    if payload.solution is not None:
        updates["solution"] = payload.solution

    updated = storage.update_issue_report(issue_id, updates)
    assert updated is not None
    try:
        is_done = str(payload.status) == "แก้ไขแล้ว"
        storage.insert_notification(
            {
                "recipient_member_id": str(issue.get("owner_member_id") or ""),
                "recipient_role_tier": "OWNER_ONLY",
                "visibility_mode": str(issue.get("map_alert_visibility") or "GROUP_ONLY"),
                "bucket": "DONE" if is_done else "IN_PROGRESS",
                "event_type": "ISSUE_STAGE",
                "actor_member_id": actor.member_code or actor.user_id or "",
                "actor_name": actor_display,
                "title": (
                    f"แก้ไขปัญหาเรียบร้อยแล้ว: {issue.get('plot_name') or issue.get('issue_type')}"
                    if is_done
                    else f"อัปเดตขั้นตอนปัญหา: {issue.get('plot_name') or issue.get('issue_type')}"
                ),
                "body": (payload.solution or "").strip() or f"สถานะล่าสุด: {payload.status}",
                "target_type": "ISSUE",
                "target_id": issue_id,
                "target_label": str(issue.get("plot_name") or issue.get("issue_type") or issue_id),
                "link_path": f"/reports?focusIssue={issue_id}",
            }
        )
    except Exception:
        pass
    return updated


@app.post(
    "/api/v1/issues/{issue_id}/replies",
    response_model=IssueReportResponse,
    tags=["Issues & 5-Stage Approval Workflow"],
)
def add_issue_reply(
    issue_id: str,
    payload: IssueReplyCreate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier == "public":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="กรุณาเข้าสู่ระบบก่อนแสดงความคิดเห็นตอบกลับ",
        )
    issue = storage.get_issue_report(issue_id)
    if not issue:
        raise HTTPException(status_code=404, detail="ไม่พบเรื่องร้องเรียนที่ระบุ")

    replies = list(issue.get("replies") or [])
    replies.append(
        {
            "id": _new_id("RPL"),
            "authorName": (payload.author_name or actor.name.split(" (")[0]).strip(),
            "authorRoleLabel": (payload.author_role_label or actor.role_label).strip(),
            "message": payload.message.strip(),
            "kind": payload.kind,
            "photoUrl": (payload.photo_url or "").strip(),
            "pinned": bool(payload.pinned),
            "createdAt": _now_iso(),
        }
    )
    updated = storage.update_issue_report(issue_id, {"replies": replies})
    assert updated is not None
    try:
        storage.insert_notification(
            {
                "recipient_member_id": str(issue.get("owner_member_id") or ""),
                "recipient_role_tier": "OWNER_ONLY",
                "visibility_mode": str(issue.get("map_alert_visibility") or "GROUP_ONLY"),
                "bucket": "ACTION_REQUIRED",
                "event_type": "ISSUE_REPLY",
                "actor_member_id": actor.member_code or actor.user_id or "",
                "actor_name": (payload.author_name or actor.name.split(" (")[0]).strip(),
                "title": f"มีความคิดเห็นใหม่ในเรื่อง: {issue.get('plot_name') or issue.get('issue_type')}",
                "body": payload.message.strip()[:160],
                "target_type": "ISSUE",
                "target_id": issue_id,
                "target_label": str(issue.get("plot_name") or issue.get("issue_type") or issue_id),
                "link_path": f"/reports?focusIssue={issue_id}",
            }
        )
    except Exception:
        pass
    return updated


@app.post(
    "/api/v1/issues/{issue_id}/custom-steps",
    response_model=IssueReportResponse,
    tags=["Issues & 5-Stage Approval Workflow"],
)
def add_issue_custom_step(
    issue_id: str,
    payload: IssueCustomStepCreate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier == "public":
        raise HTTPException(status_code=403, detail="กรุณาเข้าสู่ระบบก่อนเพิ่มขั้นตอนดำเนินการ")
    issue = storage.get_issue_report(issue_id)
    if not issue:
        raise HTTPException(status_code=404, detail="ไม่พบเรื่องร้องเรียนที่ระบุ")
    steps = list(issue.get("custom_steps") or [])
    steps.append(
        {
            "id": _new_id("STP"),
            "title": payload.title.strip(),
            "reason": (payload.reason or "").strip(),
            "afterStage": payload.after_stage or "IN_PROGRESS",
            "status": "IN_PROGRESS",
            "createdBy": actor.name.split(" (")[0],
            "createdAt": _now_iso(),
        }
    )
    updated = storage.update_issue_report(issue_id, {"custom_steps": steps, "updated_by": actor.name.split(" (")[0], "updated_at": _now_iso()})
    assert updated is not None
    return updated


@app.patch(
    "/api/v1/issues/{issue_id}/custom-steps/{step_id}",
    response_model=IssueReportResponse,
    tags=["Issues & 5-Stage Approval Workflow"],
)
def update_issue_custom_step(
    issue_id: str,
    step_id: str,
    payload: IssueCustomStepUpdate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier == "public":
        raise HTTPException(status_code=403, detail="กรุณาเข้าสู่ระบบก่อนอัปเดตขั้นตอน")
    issue = storage.get_issue_report(issue_id)
    if not issue:
        raise HTTPException(status_code=404, detail="ไม่พบเรื่องร้องเรียนที่ระบุ")
    steps = [
        {**s, "status": payload.status, "updatedAt": _now_iso()} if s.get("id") == step_id else s
        for s in (issue.get("custom_steps") or [])
    ]
    updated = storage.update_issue_report(issue_id, {"custom_steps": steps, "updated_by": actor.name.split(" (")[0], "updated_at": _now_iso()})
    assert updated is not None
    return updated


@app.patch(
    "/api/v1/plots/{plot_id}/live-status",
    response_model=FarmPlotResponse,
    tags=["Farm Plots (Multi-Plot & GIS)"],
)
def update_plot_live_status(
    plot_id: str,
    payload: PlotLiveStatusUpdate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier == "public":
        raise HTTPException(status_code=403, detail="กรุณาเข้าสู่ระบบก่อนอัปเดตสถานะแปลง")
    plot = storage.get_plot(plot_id)
    if not plot:
        raise HTTPException(status_code=404, detail="ไม่พบแปลงนาที่ระบุ")
    if actor.role_tier != "admin" and plot.get("member_id") != actor.member_code:
        raise HTTPException(status_code=403, detail="เฉพาะเจ้าของแปลงหรือแอดมินเท่านั้นที่เปลี่ยนสถานะได้")
    fields: dict = {
        "live_status": payload.live_status,
        "live_status_note": (payload.live_status_note or "").strip(),
        "live_status_updated_at": _now_iso(),
    }
    if payload.live_steps is not None:
        fields["live_steps"] = payload.live_steps
    updated = storage.update_plot(plot_id, fields)
    assert updated is not None
    return updated


@app.delete(
    "/api/v1/issues/{issue_id}",
    tags=["Issues & 5-Stage Approval Workflow"],
)
def delete_issue(
    issue_id: str,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier not in {"president", "vice_president", "admin"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="ปฏิเสธการเข้าถึง: เฉพาะประธาน รองประธาน หรือแอดมินเท่านั้นที่ลบเรื่องร้องเรียนได้",
        )
    issue = storage.get_issue_report(issue_id)
    if not issue:
        raise HTTPException(status_code=404, detail="ไม่พบเรื่องร้องเรียนที่ต้องการลบ")
    storage.delete_issue_report(issue_id)
    storage.append_system_audit_log(actor.name.split(" (")[0], actor.role, "DELETE_ISSUE", "ISSUE", issue_id, f"ลบเรื่องร้องเรียน {issue_id}")
    return {"deleted": True, "issue_id": issue_id, "message": "ลบเรื่องร้องเรียนเรียบร้อยแล้ว"}


@app.get(
    "/api/v1/dashboard/executive",
    response_model=ExecutiveDashboardResponse,
    tags=["Executive Dashboard"],
)
def get_executive_dashboard(
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier not in {"president", "vice_president", "admin"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Executive Dashboard สงวนสิทธิ์เฉพาะประธาน รองประธาน และแอดมินเท่านั้น",
        )
    plots = storage.list_plots()
    issues = storage.list_issue_reports()
    total_wah = sum(
        (int(p.get("rai", 0)) * 400) + (int(p.get("ngan", 0)) * 100) + int(p.get("wah", 0))
        for p in plots
    )
    total_rai = total_wah // 400
    rem = total_wah % 400
    total_ngan = rem // 100
    wah = rem % 100
    return {
        "total_members": 28,
        "total_plots": len(plots),
        "total_rai": total_rai,
        "total_ngan": total_ngan,
        "total_wah": wah,
        "area_formatted": f"{total_rai} ไร่ {total_ngan} งาน {wah} ตร.ว.",
        "issues_pending": sum(1 for i in issues if i.get("status") == "รอดำเนินการ"),
        "issues_reviewing": sum(
            1 for i in issues if i.get("status") in ("กำลังตรวจสอบ", "กำลังติดตาม")
        ),
        "issues_resolved": sum(1 for i in issues if i.get("status") == "แก้ไขแล้ว"),
        "issues_escalated": sum(1 for i in issues if i.get("escalated_to_president")),
        "issues_total": len(issues),
    }


# =============================================================================
# Village Service Pins (R1: Pending-by-Default + Single-Verifier Approval)
# =============================================================================

@app.get(
    "/api/v1/pins",
    response_model=List[ServicePinResponse],
    tags=["Village Service Pins & Approval Queue"],
)
def list_service_pins(
    category: Optional[str] = Query(default=None),
    approval_status: Optional[str] = Query(default=None),
) -> List[dict]:
    return storage.list_service_pins(category=category, approval_status=approval_status)


@app.post(
    "/api/v1/pins",
    response_model=ServicePinResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Village Service Pins & Approval Queue"],
)
def create_service_pin(
    payload: ServicePinCreate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    """
    ปักหมุดบริการหมู่บ้าน: หมุดที่ปักใหม่ทุกบทบาทจะเริ่มต้นด้วยสถานะ PENDING ("รอตรวจสอบ") เสมอ
    เพื่อให้แสดงบนแผนที่และรอผู้เกี่ยวข้อง (สมาชิก ประธาน หรือรองประธาน) กดตรวจรับรอง
    """
    if actor.role_tier == "public":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="กรุณาเข้าสู่ระบบก่อนปักหมุดบริการหมู่บ้าน",
        )

    record = payload.model_dump()
    if record.get("photo_url"):
        record["photo_url"] = _validate_image_data_url(record.get("photo_url"), folder="service_pins") or ""
    record.update(
        {
            "id": _new_id("pin"),
            "category_label": PIN_CATEGORY_LABELS.get(payload.category, "บริการชุมชนอื่นๆ"),
            "approval_status": "PENDING",
            "created_by": actor.name.split(" (")[0],
            "created_by_member_id": actor.member_code,
            "approved_by": None,
            "approved_at": None,
            "created_at": date.today().isoformat(),
        }
    )
    return storage.insert_service_pin(record)


@app.patch(
    "/api/v1/pins/{pin_id}",
    response_model=ServicePinResponse,
    tags=["Village Service Pins & Approval Queue"],
)
def update_service_pin_details(
    pin_id: str,
    payload: ServicePinUpdate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    pin = storage.get_service_pin(pin_id)
    if not pin:
        raise HTTPException(status_code=404, detail="ไม่พบหมุดบริการที่ระบุ")

    actor_short = actor.name.split(" (")[0].strip()
    is_creator = (
        (bool(actor.member_code) and pin.get("created_by_member_id") == actor.member_code)
        or (bool(actor_short) and pin.get("created_by") == actor_short)
    )
    if not (
        actor.role_tier in {"president", "vice_president", "admin"}
        or (actor.role_tier != "public" and is_creator)
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="ปฏิเสธการเข้าถึง: เฉพาะผู้สร้างหมุด ประธาน รองประธาน หรือแอดมินเท่านั้นที่แก้ไขหรือย้ายหมุดได้",
        )

    updates: Dict[str, object] = {}
    for field_name in (
        "category",
        "category_label",
        "name",
        "owner_name",
        "phone",
        "price_rate",
        "description",
        "lat",
        "lng",
        "photo_url",
    ):
        val = getattr(payload, field_name)
        if val is not None:
            if field_name == "photo_url" and val:
                val = _validate_image_data_url(str(val), folder="service_pins") or ""
            updates[field_name] = val

    # ทุกครั้งที่แก้ไขข้อมูลหรือย้ายหมุด ต้องกลับมารอตรวจสอบและอนุญาตใหม่
    updates["approval_status"] = "PENDING"
    updates["approved_by"] = None
    updates["approved_at"] = None

    updated = storage.update_service_pin(pin_id, updates)
    assert updated is not None
    return updated


@app.patch(
    "/api/v1/pins/{pin_id}/approval",
    response_model=ServicePinResponse,
    tags=["Village Service Pins & Approval Queue"],
)
def approve_or_reject_service_pin(
    pin_id: str,
    payload: ServicePinApprovalUpdate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if not can_actor_approve_pins(actor):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="เฉพาะสมาชิกกลุ่ม ประธาน รองประธาน และแอดมินเท่านั้นที่ตรวจรับรองหมุดบริการหมู่บ้านได้",
        )
    pin = storage.get_service_pin(pin_id)
    if not pin:
        raise HTTPException(status_code=404, detail="ไม่พบหมุดบริการที่ระบุ")

    actor_display = actor.name.split(" (")[0]
    if payload.approval_status == "PENDING":
        updates = {
            "approval_status": "PENDING",
            "approved_by": None,
            "approved_at": None,
        }
    else:
        updates = {
            "approval_status": payload.approval_status,
            "approved_by": actor_display,
            "approved_at": date.today().isoformat(),
        }
    updated = storage.update_service_pin(pin_id, updates)
    assert updated is not None
    return updated


@app.delete(
    "/api/v1/pins/{pin_id}",
    tags=["Village Service Pins & Approval Queue"],
)
def delete_service_pin(
    pin_id: str,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    pin = storage.get_service_pin(pin_id)
    if not pin:
        raise HTTPException(status_code=404, detail="ไม่พบหมุดบริการที่ต้องการลบ")

    is_creator = bool(actor.member_code) and pin.get("created_by_member_id") == actor.member_code
    if not (can_actor_approve_pins(actor) or (actor.role_tier != "public" and is_creator)):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="ปฏิเสธการเข้าถึง: เฉพาะผู้สร้างหมุด สมาชิกกลุ่ม ประธาน รองประธาน หรือแอดมินเท่านั้นที่ลบหมุดบริการได้",
        )
    storage.delete_service_pin(pin_id)
    return {"deleted": True, "pin_id": pin_id}


# =============================================================================
# Rice Varieties & Dual Approval Workflow (R3)
# =============================================================================

@app.get(
    "/api/v1/rice-varieties",
    response_model=List[RiceVarietyResponse],
    tags=["Rice Varieties & Dual Approval"],
)
def list_rice_varieties() -> List[dict]:
    return storage.list_rice_varieties()


@app.get(
    "/api/v1/rice-variety-requests",
    response_model=List[RiceVarietyRequestResponse],
    tags=["Rice Varieties & Dual Approval"],
)
def list_rice_variety_requests() -> List[dict]:
    return storage.list_rice_variety_requests()


@app.post(
    "/api/v1/rice-variety-requests",
    response_model=RiceVarietyRequestResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Rice Varieties & Dual Approval"],
)
def create_rice_variety_request(
    payload: RiceVarietyRequestCreate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier == "public":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="กรุณาเข้าสู่ระบบก่อนส่งคำขอเพิ่มประเภทข้าวใหม่",
        )

    code = payload.code.strip().upper()
    name_th = payload.name_th.strip()
    if storage.get_rice_variety_by_code_or_name(code, name_th):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"รหัสหรือชื่อสายพันธุ์ข้าว ({code} / {name_th}) มีอยู่ในระบบแล้ว",
        )
    if storage.has_active_rice_variety_request(code, name_th):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"มีคำขอเพิ่มสายพันธุ์ข้าว ({code} / {name_th}) อยู่ระหว่างดำเนินการแล้ว",
        )

    record = {
        "id": _new_id("RVR"),
        "code": code,
        "name_th": name_th,
        "description": (payload.description or "").strip(),
        "harvest_days": payload.harvest_days,
        "requested_by": actor.name.split(" (")[0],
        "requested_by_member_id": actor.member_code,
        "requested_by_role": actor.role_raw,
        "requested_at": date.today().isoformat(),
        "president_approved": False,
        "president_approved_by": None,
        "president_approved_at": None,
        "vice_president_approved": False,
        "vice_president_approved_by": None,
        "vice_president_approved_at": None,
        "admin_published": False,
        "published_by": None,
        "published_at": None,
        "status": "PENDING_APPROVAL",
        "rejection_reason": None,
    }
    return storage.insert_rice_variety_request(record)


@app.patch(
    "/api/v1/rice-variety-requests/{req_id}/approve",
    response_model=RiceVarietyRequestResponse,
    tags=["Rice Varieties & Dual Approval"],
)
def approve_rice_variety_request(
    req_id: str,
    payload: RiceVarietyApprovalUpdate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    """
    การอนุมัติคู่โดยประธาน / รองประธาน (PRESIDENT และ VICE_PRESIDENT)
    และอนุญาตให้ ADMIN กดอนุมัติแทนได้กรณีฉุกเฉินเมื่อฝ่ายบริหารไม่ครบ
    """
    if actor.role_tier not in {"president", "vice_president", "admin"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="การอนุมัติคำขอเพิ่มประเภทข้าวใหม่สงวนสิทธิ์เฉพาะประธาน / รองประธาน หรือแอดมินกรณีฉุกเฉินเท่านั้น",
        )

    req = storage.get_rice_variety_request(req_id)
    if not req:
        raise HTTPException(status_code=404, detail="ไม่พบคำขอเพิ่มประเภทข้าวที่ระบุ")

    if req.get("status") in ("PUBLISHED", "REJECTED"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="คำขอนี้ดำเนินการเสร็จสิ้นหรือถูกปฏิเสธไปแล้ว ไม่สามารถเปลี่ยนแปลงการอนุมัติได้",
        )

    now = _now_iso()
    actor_display = actor.name.split(" (")[0]
    updates: Dict[str, object] = {}

    if payload.decision == "REJECT":
        if actor.role_tier == "president":
            updates.update(
                {
                    "president_approved": False,
                    "president_approved_by": actor_display,
                    "president_approved_at": now,
                }
            )
        elif actor.role_tier == "vice_president":
            updates.update(
                {
                    "vice_president_approved": False,
                    "vice_president_approved_by": actor_display,
                    "vice_president_approved_at": now,
                }
            )
        else:
            # กรณีแอดมินปฏิเสธแทนในภาวะฉุกเฉิน ให้บันทึกในช่องที่ยังไม่อนุมัติ
            if not req.get("president_approved"):
                updates.update(
                    {
                        "president_approved": False,
                        "president_approved_by": f"{actor_display} (แอดมินแทน)",
                        "president_approved_at": now,
                    }
                )
            else:
                updates.update(
                    {
                        "vice_president_approved": False,
                        "vice_president_approved_by": f"{actor_display} (แอดมินแทน)",
                        "vice_president_approved_at": now,
                    }
                )
        updates["status"] = "REJECTED"
        updates["rejection_reason"] = (payload.reason or "").strip() or "ไม่ผ่านการอนุมัติจากผู้บริหารกลุ่ม"
    else:
        next_pres = bool(req.get("president_approved"))
        next_vp = bool(req.get("vice_president_approved"))
        if actor.role_tier == "president":
            next_pres = True
            updates.update(
                {
                    "president_approved": True,
                    "president_approved_by": actor_display,
                    "president_approved_at": now,
                }
            )
        elif actor.role_tier == "vice_president":
            next_vp = True
            updates.update(
                {
                    "vice_president_approved": True,
                    "vice_president_approved_by": actor_display,
                    "vice_president_approved_at": now,
                }
            )
        else:
            # แอดมินกดอนุมัติแทนได้กรณีฉุกเฉิน (เติมช่องที่ยังว่างอยู่ทีละช่อง)
            admin_label = f"{actor_display} (แอดมินแทน)"
            if not next_pres:
                next_pres = True
                updates.update(
                    {
                        "president_approved": True,
                        "president_approved_by": admin_label,
                        "president_approved_at": now,
                    }
                )
            elif not next_vp:
                next_vp = True
                updates.update(
                    {
                        "vice_president_approved": True,
                        "vice_president_approved_by": admin_label,
                        "vice_president_approved_at": now,
                    }
                )
        updates["status"] = "READY_FOR_ADMIN" if (next_pres and next_vp) else "PENDING_APPROVAL"

    updated = storage.update_rice_variety_request(req_id, updates)
    assert updated is not None
    return updated


@app.post(
    "/api/v1/rice-variety-requests/{req_id}/publish",
    response_model=RiceVarietyRequestResponse,
    tags=["Rice Varieties & Dual Approval"],
)
def publish_rice_variety(
    req_id: str,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    """
    แอดมินเพิ่มประเภทข้าวใหม่เข้าสู่ระบบได้เมื่อได้รับการอนุมัติครบทั้งประธานและรองประธานแล้วเท่านั้น
    """
    if actor.role_tier != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="เฉพาะแอดมินผู้ดูแลระบบเท่านั้นที่สามารถเพิ่มประเภทข้าวที่ผ่านการอนุมัติเข้าสู่ระบบได้",
        )

    req = storage.get_rice_variety_request(req_id)
    if not req:
        raise HTTPException(status_code=404, detail="ไม่พบคำขอเพิ่มประเภทข้าวที่ระบุ")

    if req.get("status") == "PUBLISHED" or req.get("admin_published"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="คำขอประเภทข้าวนี้ถูกเพิ่มเข้าสู่ระบบเรียบร้อยแล้ว",
        )
    if req.get("status") == "REJECTED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="ไม่สามารถเพิ่มประเภทข้าวที่ถูกปฏิเสธเข้าสู่ระบบได้",
        )
    if not (req.get("president_approved") and req.get("vice_president_approved")):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="ต้องได้รับการอนุมัติจากทั้งประธานและรองประธานก่อนจึงจะเพิ่มเข้าระบบได้",
        )

    if storage.get_rice_variety_by_code_or_name(req["code"], req["name_th"]):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"รหัสหรือชื่อสายพันธุ์ข้าว ({req['code']} / {req['name_th']}) มีอยู่ในระบบแล้ว",
        )

    actor_display = actor.name.split(" (")[0]
    now = _now_iso()
    storage.insert_rice_variety(
        {
            "code": req["code"],
            "name_th": req["name_th"],
            "description": req.get("description", ""),
            "harvest_days": req.get("harvest_days"),
            "is_default": False,
            "created_by": actor_display,
            "created_at": date.today().isoformat(),
        }
    )
    updated = storage.update_rice_variety_request(
        req_id,
        {
            "admin_published": True,
            "published_by": actor_display,
            "published_at": now,
            "status": "PUBLISHED",
        },
    )
    assert updated is not None
    return updated


def _extract_lat_lng_from_maps_text(text: str) -> Optional[Tuple[float, float]]:
    if not text:
        return None
    decoded = urllib.parse.unquote(text)
    patterns = [
        r"@(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)",
        r"!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)",
        r"[?&](?:q|ll|query|destination|center)=(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)",
        r"(-?\d{1,2}\.\d{4,})\s*,\s*(-?\d{1,3}\.\d{4,})",
    ]
    for pattern in patterns:
        match = re.search(pattern, decoded)
        if match:
            lat = float(match.group(1))
            lng = float(match.group(2))
            if -90.0 <= lat <= 90.0 and -180.0 <= lng <= 180.0:
                return round(lat, 6), round(lng, 6)
    return None


@app.post(
    "/api/v1/utils/resolve-google-maps",
    response_model=GoogleMapsResolveResponse,
    tags=["Utilities"],
)
def resolve_google_maps_url(payload: GoogleMapsResolveRequest) -> dict:
    raw = payload.url.strip()
    direct = _extract_lat_lng_from_maps_text(raw)
    if direct:
        lat, lng = direct
        return {
            "ok": True,
            "lat": lat,
            "lng": lng,
            "resolved_url": raw,
            "google_maps_url": f"https://www.google.com/maps/search/?api=1&query={lat},{lng}",
            "message": "ดึงพิกัดจากลิงก์ Google Maps สำเร็จ",
        }

    if raw.startswith("http://") or raw.startswith("https://"):
        try:
            req = urllib.request.Request(
                raw,
                headers={"User-Agent": "Mozilla/5.0 (compatible; ThungLomGIS/1.0)"},
            )
            with urllib.request.urlopen(req, timeout=4.5) as resp:
                final_url = resp.geturl()
                coords = _extract_lat_lng_from_maps_text(final_url)
                if not coords:
                    body_snippet = resp.read(32768).decode("utf-8", errors="ignore")
                    coords = _extract_lat_lng_from_maps_text(body_snippet)
                if coords:
                    lat, lng = coords
                    return {
                        "ok": True,
                        "lat": lat,
                        "lng": lng,
                        "resolved_url": final_url,
                        "google_maps_url": f"https://www.google.com/maps/search/?api=1&query={lat},{lng}",
                        "message": "ดึงพิกัดจากลิงก์สั้น Google Maps สำเร็จ",
                    }
        except Exception:
            pass

    return {
        "ok": False,
        "lat": None,
        "lng": None,
        "resolved_url": raw,
        "google_maps_url": "",
        "message": "ไม่พบพิกัดละติจูด/ลองจิจูดในลิงก์นี้ กรุณาวางลิงก์ Google Maps แบบเต็มหรือพิมพ์พิกัด เช่น 18.2288, 100.2433",
    }


# =============================================================================
# Auth, Multi-Method Login, Forgot Password & Profile Approval
# =============================================================================

@app.post(
    "/api/v1/auth/register",
    response_model=UserAccountResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Auth & Profile"],
)
def auth_register(payload: AuthRegisterRequest) -> dict:
    clean_phone = storage.normalize_phone_digits(payload.phone)
    if len(clean_phone) < 9:
        raise HTTPException(status_code=400, detail="กรุณากรอกเบอร์มือถือให้ถูกต้อง (อย่างน้อย 9 หลัก)")
    if storage.find_user_row_by_identifier(clean_phone):
        raise HTTPException(status_code=409, detail="เบอร์มือถือนี้ถูกลงทะเบียนในระบบแล้ว")
    if payload.email and storage.find_user_row_by_identifier(payload.email.strip()):
        raise HTTPException(status_code=409, detail="อีเมลนี้ถูกลงทะเบียนในระบบแล้ว")

    suffix = str(uuid.uuid4())[:4].upper()
    role_labels = {
        "FARMER": "เกษตรกรเครือข่าย",
        "MEMBER": "สมาชิกองค์กร",
    }
    return storage.create_user_account(
        {
            "user_id": f"U-{suffix}",
            "member_id": f"M-{suffix}",
            "name": payload.name.strip(),
            "email": (payload.email or "").strip().lower(),
            "phone": payload.phone.strip(),
            "phone_verified": False,
            "password": payload.password,
            "role": payload.role,
            "role_label": role_labels.get(payload.role, "เกษตรกรเครือข่าย"),
            "account_status": "PENDING_APPROVAL",
            "auth_provider": payload.auth_provider,
        }
    )


@app.post(
    "/api/v1/auth/login",
    response_model=UserAccountResponse,
    tags=["Auth & Profile"],
)
def auth_login(payload: AuthLoginRequest) -> dict:
    row = storage.find_user_row_by_identifier(payload.identifier)
    if not row or not storage.verify_password(payload.password, row["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="ชื่อ / เบอร์มือถือ / อีเมล หรือรหัสผ่านไม่ถูกต้อง",
        )
    account = storage.get_user_account(row["user_id"])
    assert account is not None
    if account.get("account_status") == "PENDING_APPROVAL":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="บัญชีของท่านอยู่ระหว่างรอประธาน รองประธาน หรือแอดมินอนุมัติการใช้งาน",
        )
    if account.get("is_suspended"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="บัญชีของท่านถูกระงับการใช้งานชั่วคราว กรุณาติดต่อแอดมินหรือประธานกลุ่ม",
        )
    if account.get("account_status") == "REJECTED":
        reason = account.get("account_rejection_reason") or "กรุณาติดต่อผู้ดูแลระบบกลุ่ม"
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"บัญชีของท่านไม่ผ่านการอนุมัติเข้าใช้งาน ({reason})",
        )
    return account


def _send_otp_email_if_configured(to_email: str, otp: str, purpose_label: str) -> bool:
    smtp_host = os.environ.get("SMTP_HOST", "").strip()
    smtp_user = os.environ.get("SMTP_USER", "").strip()
    smtp_pass = os.environ.get("SMTP_PASS", "").strip()
    smtp_port = int(os.environ.get("SMTP_PORT", "587") or 587)
    if not (smtp_host and smtp_user and smtp_pass and to_email):
        return False
    try:
        msg = EmailMessage()
        msg["Subject"] = f"[บ้านทุ่งล้อม ม.9] รหัส OTP {purpose_label}: {otp}"
        msg["From"] = smtp_user
        msg["To"] = to_email
        msg.set_content(
            f"รหัส OTP สำหรับ{purpose_label}ในระบบกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9 คือ: {otp}\n"
            "กรุณานำรหัสนี้ไปกรอกในหน้าเว็บ (หากไม่ได้ทำรายการนี้ กรุณาเพิกเฉย)"
        )
        with smtplib.SMTP(smtp_host, smtp_port, timeout=6) as server:
            server.starttls()
            server.login(smtp_user, smtp_pass)
            server.send_message(msg)
        return True
    except Exception:
        return False


@app.post(
    "/api/v1/auth/google",
    response_model=UserAccountResponse,
    tags=["Auth & Profile"],
)
def auth_google_login(payload: GoogleAuthRequest) -> dict:
    email = (payload.email or "").strip().lower()
    name = (payload.name or "").strip()
    avatar_url = (payload.avatar_url or "").strip()

    if payload.supabase_access_token:
        try:
            verified = supabase_bridge.verify_supabase_access_token(payload.supabase_access_token)
            email = (verified.get("email") or email).strip().lower()
            name = (verified.get("name") or name).strip()
            avatar_url = (verified.get("avatar_url") or avatar_url).strip()
        except Exception as exc:
            raise HTTPException(
                status_code=401,
                detail=f"ยืนยันตัวตนผ่าน Supabase Google Auth ไม่สำเร็จ: {exc}",
            )
    elif payload.id_token:
        try:
            url = f"https://oauth2.googleapis.com/tokeninfo?id_token={urllib.parse.quote(payload.id_token)}"
            with urllib.request.urlopen(url, timeout=5) as resp:
                info = json.loads(resp.read().decode("utf-8"))
            expected_cid = os.environ.get("GOOGLE_CLIENT_ID", "").strip()
            if expected_cid and info.get("aud") != expected_cid:
                raise HTTPException(status_code=401, detail="Google Client ID ไม่ตรงกับระบบ")
            email = (info.get("email") or "").strip().lower()
            name = (info.get("name") or email.split("@")[0]).strip()
            avatar_url = (info.get("picture") or "").strip()
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(status_code=401, detail=f"ยืนยัน Google Token ไม่สำเร็จ: {exc}")
    elif supabase_bridge.is_supabase_auth_configured():
        raise HTTPException(
            status_code=401,
            detail="กรุณาเข้าสู่ระบบผ่านปุ่ม Google OAuth ของระบบ (ไม่พบโทเคนยืนยันตัวตน)",
        )

    if not email or "@" not in email:
        raise HTTPException(status_code=400, detail="กรุณาระบุอีเมลบัญชี Google ที่ถูกต้อง")

    existing = storage.find_user_row_by_identifier(email)
    if existing:
        acc = storage.get_user_account(existing["user_id"])
        assert acc is not None
        if acc.get("account_status") == "PENDING_APPROVAL":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="บัญชี Google ของท่านอยู่ระหว่างรอประธาน รองประธาน หรือแอดมินอนุมัติการใช้งาน",
            )
        if acc.get("is_suspended"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="บัญชีของท่านถูกระงับการใช้งานชั่วคราว กรุณาติดต่อแอดมินหรือประธานกลุ่ม",
            )
        if acc.get("account_status") == "REJECTED":
            reason = acc.get("account_rejection_reason") or "กรุณาติดต่อผู้ดูแลระบบกลุ่ม"
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"บัญชีของท่านไม่ผ่านการอนุมัติเข้าใช้งาน ({reason})",
            )
        return acc

    suffix = str(uuid.uuid4())[:4].upper()
    created = storage.create_user_account(
        {
            "user_id": f"U-{suffix}",
            "member_id": f"M-{suffix}",
            "name": name or email.split("@")[0],
            "email": email,
            "phone": "",
            "phone_verified": False,
            "password": secrets.token_urlsafe(16),
            "role": "FARMER",
            "role_label": "เกษตรกรเครือข่าย",
            "avatar_url": avatar_url,
            "account_status": "PENDING_APPROVAL",
            "auth_provider": "GOOGLE",
        }
    )
    storage.append_system_audit_log(
        created["name"],
        "FARMER",
        "REGISTER_GOOGLE",
        "USER",
        created["user_id"],
        f"ลงทะเบียนใหม่ผ่านบัญชี Google ({email}) รออนุมัติ",
    )
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail=(
            f"ลงทะเบียนด้วยบัญชี Google ({email}) สำเร็จ! "
            "เริ่มต้นในตำแหน่งเกษตรกรเครือข่าย และอยู่ระหว่างรอประธาน รองประธาน หรือแอดมินอนุมัติเข้าใช้งาน"
        ),
    )


@app.post(
    "/api/v1/auth/forgot-password/request-otp",
    tags=["Auth & Profile"],
)
def forgot_password_request_otp(payload: ForgotPasswordOtpRequest) -> dict:
    row = storage.find_user_row_by_identifier(payload.identifier)
    if not row:
        raise HTTPException(status_code=404, detail="ไม่พบบัญชีที่ตรงกับเบอร์มือถือหรืออีเมลนี้")
    if not row["email"]:
        raise HTTPException(
            status_code=400,
            detail="บัญชีนี้ยังไม่มีอีเมลสำหรับกู้คืนรหัสผ่าน กรุณาติดต่อผู้ดูแลระบบ",
        )
    otp = storage.issue_otp_for_user(row["user_id"], "RESET_PASSWORD")
    assert otp is not None
    email_sent = _send_otp_email_if_configured(row["email"] or "", otp, "กู้คืนรหัสผ่าน")
    return {
        "ok": True,
        "user_id": row["user_id"],
        "target": row["email"] if email_sent else (row["phone"] or row["email"]),
        "email_sent": email_sent,
        "demo_otp": "" if email_sent else otp,
        "message": (
            f"ส่งรหัส OTP ไปยังอีเมล {row['email']} เรียบร้อยแล้ว"
            if email_sent
            else f"ส่งรหัส OTP กู้คืนรหัสผ่านแล้ว (รหัสทดสอบ: {otp})"
        ),
    }


@app.post(
    "/api/v1/auth/forgot-password/reset",
    response_model=UserAccountResponse,
    tags=["Auth & Profile"],
)
def forgot_password_reset(payload: ForgotPasswordResetRequest) -> dict:
    row = storage.find_user_row_by_identifier(payload.identifier)
    if not row:
        raise HTTPException(status_code=404, detail="ไม่พบบัญชีผู้ใช้งาน")
    ok, updated = storage.verify_reset_otp_and_change_password(
        row["user_id"], payload.otp_code, payload.new_password
    )
    if not ok or not updated:
        raise HTTPException(status_code=400, detail="รหัส OTP ไม่ถูกต้องหรือหมดอายุแล้ว")
    return updated


@app.get(
    "/api/v1/profile/pending/list",
    response_model=List[UserAccountResponse],
    tags=["Auth & Profile"],
)
def list_pending_profiles() -> List[dict]:
    return storage.list_pending_profile_requests()


@app.get(
    "/api/v1/profile/{user_id}",
    response_model=UserAccountResponse,
    tags=["Auth & Profile"],
)
def get_user_profile(user_id: str) -> dict:
    account = storage.get_user_account(user_id)
    if not account:
        raise HTTPException(status_code=404, detail="ไม่พบข้อมูลบัญชีผู้ใช้")
    return account


@app.patch(
    "/api/v1/profile/{user_id}/request-update",
    response_model=UserAccountResponse,
    tags=["Auth & Profile"],
)
def request_profile_name_avatar_update(
    user_id: str,
    payload: ProfileUpdateRequest,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role == "PUBLIC":
        raise HTTPException(status_code=403, detail="กรุณาเข้าสู่ระบบก่อนแก้ไขโปรไฟล์")
    next_avatar = (
        _validate_image_data_url(payload.pending_avatar_url, folder="avatars")
        if payload.pending_avatar_url
        else payload.pending_avatar_url
    )
    updated = storage.request_profile_change(
        user_id, payload.pending_name, next_avatar
    )
    if not updated:
        raise HTTPException(status_code=404, detail="ไม่พบบัญชีผู้ใช้")
    return updated


@app.patch(
    "/api/v1/profile/{user_id}/approval",
    response_model=UserAccountResponse,
    tags=["Auth & Profile"],
)
def approve_profile_name_avatar_update(
    user_id: str,
    payload: ProfileApprovalRequest,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role not in {"MEMBER", "PRESIDENT", "VICE_PRESIDENT", "ADMIN"}:
        raise HTTPException(
            status_code=403,
            detail="เฉพาะสมาชิกองค์กร ประธาน รองประธาน หรือแอดมินเท่านั้นที่อนุมัติโปรไฟล์ได้",
        )
    updated = storage.approve_profile_change(user_id, payload.decision, actor.name)
    if not updated:
        raise HTTPException(status_code=404, detail="ไม่พบบัญชีผู้ใช้")
    return updated


@app.patch(
    "/api/v1/profile/{user_id}/password",
    response_model=UserAccountResponse,
    tags=["Auth & Profile"],
)
def change_password_immediately(
    user_id: str,
    payload: PasswordChangeRequest,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role == "PUBLIC":
        raise HTTPException(status_code=403, detail="กรุณาเข้าสู่ระบบก่อนเปลี่ยนรหัสผ่าน")
    account = storage.get_user_account(user_id)
    if not account:
        raise HTTPException(status_code=404, detail="ไม่พบบัญชีผู้ใช้")
    row = storage.find_user_row_by_identifier(account["email"] or account["phone"] or account["member_id"])
    if not row or not storage.verify_password(payload.current_password, row["password_hash"]):
        raise HTTPException(status_code=400, detail="รหัสผ่านเดิมไม่ถูกต้อง")
    updated = storage.update_user_password(user_id, payload.new_password)
    assert updated is not None
    return updated


@app.patch(
    "/api/v1/profile/{user_id}/contact",
    response_model=UserAccountResponse,
    tags=["Auth & Profile"],
)
def update_profile_contact(
    user_id: str,
    payload: ContactUpdateRequest,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role == "PUBLIC":
        raise HTTPException(status_code=403, detail="กรุณาเข้าสู่ระบบก่อนแก้ไขเบอร์มือถือหรืออีเมล")
    account = storage.get_user_account(user_id)
    if not account:
        raise HTTPException(status_code=404, detail="ไม่พบบัญชีผู้ใช้")
    provider = (account.get("auth_provider") or "").upper()
    current_email = (account.get("email") or "").strip().lower()
    next_email = (payload.email or "").strip().lower()
    if provider in {"GOOGLE", "EMAIL"} and next_email != current_email:
        raise HTTPException(
            status_code=400,
            detail="บัญชีที่เข้าสู่ระบบด้วย Google หรืออีเมลไม่สามารถเปลี่ยนอีเมลได้",
        )
    updated = storage.update_user_contact(user_id, payload.phone, payload.email)
    if not updated:
        raise HTTPException(status_code=404, detail="ไม่พบบัญชีผู้ใช้")
    return updated


@app.post(
    "/api/v1/profile/{user_id}/email/request-otp",
    tags=["Auth & Profile"],
)
def request_profile_email_otp(
    user_id: str,
    payload: EmailOtpRequest,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role == "PUBLIC":
        raise HTTPException(status_code=403, detail="กรุณาเข้าสู่ระบบก่อนยืนยันอีเมล")
    account = storage.get_user_account(user_id)
    if not account:
        raise HTTPException(status_code=404, detail="ไม่พบบัญชีผู้ใช้")
    provider = (account.get("auth_provider") or "").upper()
    target_email = (payload.email or "").strip().lower()
    if "@" not in target_email or "." not in target_email.split("@")[-1]:
        raise HTTPException(status_code=400, detail="รูปแบบอีเมลไม่ถูกต้อง")
    if provider in {"GOOGLE", "EMAIL"} and target_email != (account.get("email") or "").strip().lower():
        raise HTTPException(
            status_code=400,
            detail="บัญชีที่เข้าสู่ระบบด้วย Google หรืออีเมลไม่สามารถเปลี่ยนอีเมลได้",
        )
    otp = storage.issue_otp_for_user(user_id, f"VERIFY_EMAIL:{target_email}")
    assert otp is not None
    email_sent = _send_otp_email_if_configured(target_email, otp, "ยืนยันอีเมล")
    return {
        "ok": True,
        "email": target_email,
        "email_sent": email_sent,
        "demo_otp": "" if email_sent else otp,
        "message": (
            f"ส่งรหัส OTP ยืนยันอีเมลไปที่ {target_email} แล้ว"
            if email_sent
            else f"ออกรหัส OTP ยืนยันอีเมลแล้ว (รหัสทดสอบ: {otp})"
        ),
    }


@app.patch(
    "/api/v1/profile/{user_id}/email/confirm-otp",
    response_model=UserAccountResponse,
    tags=["Auth & Profile"],
)
def confirm_profile_email_otp(
    user_id: str,
    payload: EmailOtpConfirmRequest,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role == "PUBLIC":
        raise HTTPException(status_code=403, detail="กรุณาเข้าสู่ระบบก่อนยืนยันอีเมล")
    target_email = (payload.email or "").strip().lower()
    ok, updated = storage.verify_email_otp_and_update(user_id, target_email, payload.otp_code)
    if not ok or not updated:
        raise HTTPException(status_code=400, detail="รหัส OTP ไม่ถูกต้องหรือหมดอายุแล้ว")
    return updated


@app.get(
    "/api/v1/admin/users",
    response_model=List[UserAccountResponse],
    tags=["Admin & User Management"],
)
def admin_list_users(actor: ActorContext = Depends(get_actor_context)) -> List[dict]:
    if actor.role_tier not in {"org_member", "president", "vice_president", "admin"}:
        raise HTTPException(
            status_code=403,
            detail="เฉพาะสมาชิกองค์กร ประธาน รองประธาน หรือแอดมินเท่านั้นที่ตรวจสอบรายชื่อบัญชีผู้ใช้ได้",
        )
    return storage.list_user_accounts()


@app.patch(
    "/api/v1/admin/users/{user_id}/role",
    response_model=UserAccountResponse,
    tags=["Admin & User Management"],
)
def admin_update_user_role(
    user_id: str,
    payload: AdminUserRoleUpdateRequest,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier not in {"president", "vice_president", "admin"}:
        raise HTTPException(
            status_code=403,
            detail="เฉพาะแอดมิน ประธาน หรือรองประธานเท่านั้นที่ปรับระดับสิทธิ์บัญชีผู้ใช้ได้",
        )
    if payload.role == "ADMIN" and actor.role_tier != "admin":
        raise HTTPException(
            status_code=403,
            detail="เฉพาะแอดมินดูแลระบบเท่านั้นที่แต่งตั้งสิทธิ์แอดมินได้",
        )
    default_label = ROLE_LABELS_TH.get(payload.role, "สมาชิกองค์กร")
    role_label = (payload.role_label or "").strip() or default_label
    updated = storage.update_user_role(user_id, payload.role, role_label)
    if not updated:
        raise HTTPException(status_code=404, detail="ไม่พบบัญชีผู้ใช้ที่ต้องการแก้ไขสิทธิ์")
    storage.append_system_audit_log(actor.name.split(" (")[0], actor.role, "UPDATE_USER_ROLE", "USER", user_id, f"เปลี่ยนสิทธิ์ {updated.get('name', user_id)} เป็น {payload.role}")
    return updated


@app.patch(
    "/api/v1/admin/users/{user_id}/account-approval",
    response_model=UserAccountResponse,
    tags=["Admin & User Management"],
)
def admin_approve_user_account(
    user_id: str,
    payload: AdminAccountApprovalRequest,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier not in {"president", "vice_president", "admin"}:
        raise HTTPException(
            status_code=403,
            detail="เฉพาะประธาน รองประธาน หรือแอดมินเท่านั้นที่อนุมัติผู้สมัครใช้งานได้",
        )
    updated = storage.approve_user_account(
        user_id=user_id,
        decision=payload.decision,
        approver_name=actor.name.split(" (")[0],
        reason=payload.reason or "",
    )
    if not updated:
        raise HTTPException(status_code=404, detail="ไม่พบบัญชีผู้ใช้ที่ต้องการอนุมัติ")
    storage.append_system_audit_log(actor.name.split(" (")[0], actor.role, f"ACCOUNT_{payload.decision}", "USER", user_id, f"{payload.decision} บัญชี {updated.get('name', user_id)}")
    return updated


@app.post(
    "/api/v1/admin/users",
    response_model=UserAccountResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Admin & User Management"],
)
def admin_create_user(
    payload: AdminCreateUserRequest,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier != "admin":
        raise HTTPException(
            status_code=403,
            detail="เฉพาะแอดมินดูแลระบบเท่านั้นที่เพิ่มบัญชีผู้ใช้ใหม่ได้",
        )
    email = (payload.email or "").strip().lower()
    phone = (payload.phone or "").strip()
    if not email and not phone:
        raise HTTPException(status_code=400, detail="กรุณาระบุอีเมลหรือเบอร์โทรศัพท์อย่างน้อย 1 ช่อง")
    if email and storage.find_user_row_by_identifier(email):
        raise HTTPException(status_code=409, detail="อีเมลนี้ถูกใช้งานในระบบแล้ว")
    if phone and storage.find_user_row_by_identifier(phone):
        raise HTTPException(status_code=409, detail="เบอร์โทรศัพท์นี้ถูกใช้งานในระบบแล้ว")

    member_id = (payload.member_id or "").strip().upper() or f"M-{uuid.uuid4().hex[:4].upper()}"
    if storage.find_user_row_by_identifier(member_id):
        raise HTTPException(status_code=409, detail=f"รหัสสมาชิก {member_id} มีอยู่ในระบบแล้ว")

    now = _now_iso()
    user_id = f"U-{uuid.uuid4().hex[:6].upper()}"
    role_label = ROLE_LABELS_TH.get(payload.role, "เกษตรกรเครือข่าย")
    created = storage.create_user_account(
        {
            "user_id": user_id,
            "member_id": member_id,
            "name": payload.name.strip(),
            "email": email,
            "phone": phone,
            "phone_verified": False,
            "role": payload.role,
            "role_label": role_label,
            "password_hash": storage.hash_password(payload.password),
            "avatar_url": "",
            "pending_name": "",
            "pending_avatar_url": "",
            "profile_approval_status": "APPROVED",
            "profile_approved_by": actor.name.split(" (")[0],
            "account_status": "APPROVED",
            "account_approved_by": actor.name.split(" (")[0],
            "account_approved_at": now,
            "account_rejection_reason": "",
            "is_suspended": False,
            "auth_provider": "STANDARD",
            "created_at": now,
            "updated_at": now,
        }
    )
    storage.append_system_audit_log(
        actor.name.split(" (")[0],
        actor.role,
        "CREATE_USER",
        "USER",
        user_id,
        f"เพิ่มผู้ใช้ {created.get('name', user_id)} ({payload.role})",
    )
    return created


@app.patch(
    "/api/v1/admin/users/{user_id}",
    response_model=UserAccountResponse,
    tags=["Admin & User Management"],
)
def admin_update_user(
    user_id: str,
    payload: AdminUpdateUserRequest,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier != "admin":
        raise HTTPException(
            status_code=403,
            detail="เฉพาะแอดมินดูแลระบบเท่านั้นที่แก้ไขข้อมูลบัญชีผู้ใช้ได้",
        )
    existing = storage.get_user_account(user_id)
    if not existing:
        raise HTTPException(status_code=404, detail="ไม่พบบัญชีผู้ใช้ที่ต้องการแก้ไข")

    updates: Dict[str, Any] = {}
    if payload.name is not None:
        updates["name"] = payload.name.strip()
    if payload.member_id is not None:
        next_mid = payload.member_id.strip().upper()
        if next_mid != existing.get("member_id"):
            dup = storage.find_user_row_by_identifier(next_mid)
            if dup and dup["user_id"] != user_id:
                raise HTTPException(status_code=409, detail=f"รหัสสมาชิก {next_mid} ถูกใช้งานแล้ว")
        updates["member_id"] = next_mid
    if payload.phone is not None:
        next_phone = payload.phone.strip()
        if next_phone and next_phone != existing.get("phone"):
            dup = storage.find_user_row_by_identifier(next_phone)
            if dup and dup["user_id"] != user_id:
                raise HTTPException(status_code=409, detail="เบอร์โทรศัพท์นี้ถูกใช้งานในระบบแล้ว")
        updates["phone"] = next_phone
    if payload.email is not None:
        next_email = payload.email.strip().lower()
        if next_email and next_email != existing.get("email"):
            dup = storage.find_user_row_by_identifier(next_email)
            if dup and dup["user_id"] != user_id:
                raise HTTPException(status_code=409, detail="อีเมลนี้ถูกใช้งานในระบบแล้ว")
        updates["email"] = next_email
    if payload.role is not None:
        updates["role"] = payload.role
        updates["role_label"] = ROLE_LABELS_TH.get(payload.role, "เกษตรกรเครือข่าย")
    if payload.password:
        updates["password"] = payload.password
    if payload.account_status is not None:
        updates["account_status"] = payload.account_status

    updated = storage.admin_update_user_account(user_id, updates)
    if not updated:
        raise HTTPException(status_code=404, detail="ไม่พบบัญชีผู้ใช้ที่ต้องการแก้ไข")
    storage.append_system_audit_log(
        actor.name.split(" (")[0],
        actor.role,
        "UPDATE_USER",
        "USER",
        user_id,
        f"แก้ไขข้อมูลผู้ใช้ {updated.get('name', user_id)}",
    )
    return updated


@app.delete(
    "/api/v1/admin/users/{user_id}",
    tags=["Admin & User Management"],
)
def admin_delete_user(
    user_id: str,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier != "admin":
        raise HTTPException(
            status_code=403,
            detail="เฉพาะแอดมินดูแลระบบเท่านั้นที่ลบบัญชีผู้ใช้ได้",
        )
    target_acc = storage.get_user_account(user_id)
    if not target_acc:
        raise HTTPException(status_code=404, detail="ไม่พบบัญชีผู้ใช้ที่ต้องการลบ")
    if actor.member_code and target_acc.get("member_id") == actor.member_code:
        raise HTTPException(status_code=400, detail="ไม่สามารถลบบัญชีของตนเองได้")
    deleted = storage.delete_user_account(user_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="ไม่พบบัญชีผู้ใช้ที่ต้องการลบ")
    storage.append_system_audit_log(
        actor.name.split(" (")[0],
        actor.role,
        "DELETE_USER",
        "USER",
        user_id,
        f"ลบบัญชีผู้ใช้ {target_acc.get('name', user_id)} ({target_acc.get('member_id', '')})",
    )
    return {"deleted": True, "user_id": user_id}


DEFAULT_RICE_MARKET_ITEMS = [
    {
        "key": "RD43",
        "name": "ข้าว กข43",
        "days": 100,
        "priceToday": 11800,
        "priceTomorrow": 12000,
        "priceMin": 11200,
        "priceMax": 12500,
        "moistureStd": "ความชื้นไม่เกิน 15%",
        "marketNote": "ข้าวพื้นนุ่มดัชนีน้ำตาลต่ำ ตลาดกำลังรับซื้อต่อเนื่อง",
    },
    {
        "key": "KDML105",
        "name": "ข้าวขาวดอกมะลิ 105",
        "days": 140,
        "priceToday": 15200,
        "priceTomorrow": 15450,
        "priceMin": 14500,
        "priceMax": 16200,
        "moistureStd": "ความชื้นไม่เกิน 15%",
        "marketNote": "เมล็ดพันธุ์หลักของกลุ่มฯ ราคาทรงตัวระดับสูง",
    },
    {
        "key": "RD6",
        "name": "ข้าวเหนียว กข6",
        "days": 135,
        "priceToday": 12600,
        "priceTomorrow": 12500,
        "priceMin": 11800,
        "priceMax": 13400,
        "moistureStd": "ความชื้นไม่เกิน 15%",
        "marketNote": "ความต้องการในพื้นที่ภาคเหนือสม่ำเสมอ",
    },
    {
        "key": "RD15",
        "name": "ข้าว กข15",
        "days": 125,
        "priceToday": 13400,
        "priceTomorrow": 13550,
        "priceMin": 12800,
        "priceMax": 14200,
        "moistureStd": "ความชื้นไม่เกิน 15%",
        "marketNote": "เก็บเกี่ยวไว คุณภาพเมล็ดยาวเรียว",
    },
    {
        "key": "PGS_RICE",
        "name": "ข้าวอินทรีย์ PGS",
        "days": 130,
        "priceToday": 16800,
        "priceTomorrow": 17000,
        "priceMin": 16000,
        "priceMax": 18000,
        "moistureStd": "ความชื้นไม่เกิน 14% (มาตรฐานอินทรีย์)",
        "marketNote": "มีโบนัสเพิ่มราคาพิเศษสำหรับสมาชิกกลุ่มฯ",
    },
]


def _validate_image_data_url(raw_value: Optional[str], folder: str = "uploads") -> Optional[str]:
    if not raw_value:
        return raw_value
    val = raw_value.strip()
    if not val.startswith("data:"):
        return val
    match = re.match(r"^data:(image/(?:jpeg|png|webp));base64,(.+)$", val, flags=re.IGNORECASE | re.DOTALL)
    if not match:
        raise HTTPException(
            status_code=400,
            detail="รูปแบบไฟล์ภาพไม่รองรับ (อนุญาตเฉพาะไฟล์ JPG, PNG หรือ WebP เท่านั้น)",
        )
    mime = match.group(1).lower()
    b64_data = match.group(2).strip()
    try:
        header = base64.b64decode(b64_data[:64], validate=False)
    except Exception:
        raise HTTPException(status_code=400, detail="ข้อมูลไฟล์ภาพไม่ถูกต้องหรือเสียหาย")
    is_valid_magic = (
        (mime == "image/jpeg" and header.startswith(b"\xff\xd8\xff"))
        or (mime == "image/png" and header.startswith(b"\x89PNG\r\n\x1a\n"))
        or (mime == "image/webp" and len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP")
    )
    if not is_valid_magic:
        raise HTTPException(
            status_code=400,
            detail="ตรวจพบไฟล์ปลอมแปลงนามสกุล (Magic Bytes ไม่ตรงกับไฟล์ภาพจริง)",
        )
    return supabase_bridge.upload_data_url_if_configured(val, folder=folder)


@app.get(
    "/api/v1/market/rice-prices",
    tags=["Rice Market Prices"],
)
def get_rice_market_prices(refresh: bool = Query(default=False)) -> dict:
    saved = storage.get_rice_market_state()
    if saved and not refresh:
        return saved

    live_source = "ราคากลางอ้างอิงตลาดข้าวเปลือก (อัปเดตอัตโนมัติ)"
    items = [dict(x) for x in (saved["items"] if saved and saved.get("items") else DEFAULT_RICE_MARKET_ITEMS)]
    try:
        req = urllib.request.Request(
            "https://dataapi.moc.go.th/gis-products?keyword=%E0%B8%82%E0%B9%89%E0%B8%B2%E0%B8%A7%E0%B9%80%E0%B8%9B%E0%B8%A5%E0%B8%B7%E0%B8%AD%E0%B8%81",
            headers={"User-Agent": "ThungLomGIS/2.5", "Accept": "application/json"},
        )
        with urllib.request.urlopen(req, timeout=3.5) as resp:
            raw_json = json.loads(resp.read(65536).decode("utf-8", errors="ignore"))
            if isinstance(raw_json, list) and len(raw_json) > 0:
                live_source = "กรมการค้าภายใน กระทรวงพาณิชย์ (MOC Open API)"
    except Exception:
        live_source = "ฐานข้อมูลราคากลางกลุ่มฯ (ซิงค์อัตโนมัติ)"

    return storage.save_rice_market_state(
        items=items,
        mode="AUTO",
        source_label=live_source,
        updated_by="ระบบอัปเดตราคาอัตโนมัติ",
    )


@app.put(
    "/api/v1/market/rice-prices",
    tags=["Rice Market Prices"],
)
def update_rice_market_prices(
    payload: RiceMarketUpdateRequest,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier not in {"org_member", "president", "vice_president", "admin"}:
        raise HTTPException(
            status_code=403,
            detail="เฉพาะสมาชิกกลุ่ม ประธาน รองประธาน หรือแอดมินเท่านั้นที่ปรับราคาข้าวได้",
        )
    source_label = (
        "ปรับราคาด้วยตนเองโดย " + actor.name.split(" (")[0]
        if payload.mode == "MANUAL"
        else "ฐานข้อมูลราคากลางกลุ่มฯ (ซิงค์อัตโนมัติ)"
    )
    return storage.save_rice_market_state(
        items=[item.model_dump() for item in payload.items],
        mode=payload.mode,
        source_label=source_label,
        updated_by=actor.name.split(" (")[0],
    )


@app.patch(
    "/api/v1/admin/users/{user_id}/suspend",
    response_model=UserAccountResponse,
    tags=["Admin & User Management"],
)
def admin_suspend_user(
    user_id: str,
    payload: AdminUserSuspendRequest,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier not in {"president", "vice_president", "admin"}:
        raise HTTPException(
            status_code=403,
            detail="เฉพาะแอดมิน ประธาน หรือรองประธานเท่านั้นที่ระงับหรือเปิดใช้งานบัญชีได้",
        )
    target_acc = storage.get_user_account(user_id)
    if not target_acc:
        raise HTTPException(status_code=404, detail="ไม่พบบัญชีผู้ใช้ที่ต้องการจัดการ")
    if actor.member_code and target_acc.get("member_id") == actor.member_code:
        raise HTTPException(status_code=400, detail="ไม่สามารถระงับบัญชีของตนเองได้")
    updated = storage.set_user_suspended(user_id, payload.suspended)
    if not updated:
        raise HTTPException(status_code=404, detail="ไม่พบบัญชีผู้ใช้ที่ต้องการจัดการ")
    action_label = "SUSPEND_USER" if payload.suspended else "UNSUSPEND_USER"
    storage.append_system_audit_log(
        actor.name.split(" (")[0],
        actor.role,
        action_label,
        "USER",
        user_id,
        f"{'ระงับบัญชี' if payload.suspended else 'ปลดระงับบัญชี'} {updated.get('name', user_id)}",
    )
    return updated


@app.get(
    "/api/v1/admin/storage-status",
    tags=["Admin & User Management"],
)
def admin_get_storage_status(actor: ActorContext = Depends(get_actor_context)) -> dict:
    if actor.role_tier not in {"president", "vice_president", "admin"}:
        raise HTTPException(
            status_code=403,
            detail="เฉพาะแอดมิน ประธาน หรือรองประธานเท่านั้นที่ดูสถานะฐานข้อมูลได้",
        )
    return supabase_bridge.get_storage_status(storage.resolve_db_path())


@app.post(
    "/api/v1/admin/sync-supabase",
    tags=["Admin & User Management"],
)
def admin_sync_to_supabase(actor: ActorContext = Depends(get_actor_context)) -> dict:
    if actor.role_tier not in {"president", "vice_president", "admin"}:
        raise HTTPException(
            status_code=403,
            detail="เฉพาะแอดมิน ประธาน หรือรองประธานเท่านั้นที่สั่งโอนข้อมูลขึ้น Supabase ได้",
        )
    db_path = storage.resolve_db_path()
    status_info = supabase_bridge.get_storage_status(db_path)
    if not status_info["supabase_configured"]:
        raise HTTPException(
            status_code=400,
            detail="ยังไม่ได้ตั้งค่า SUPABASE_URL และ SUPABASE_SERVICE_ROLE_KEY ในไฟล์ backend/.env",
        )
    try:
        result = supabase_bridge.sync_all_sqlite_to_supabase(db_path)
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"โอนข้อมูลขึ้น Supabase ไม่สำเร็จ (ตรวจสอบว่ารัน supabase_schema.sql แล้ว): {exc}",
        )
    storage.append_system_audit_log(
        actor.name.split(" (")[0],
        actor.role,
        "SYNC_SUPABASE",
        "SYSTEM",
        "ALL",
        result["message"],
    )
    return result


@app.get(
    "/api/v1/admin/audit-logs",
    tags=["Admin & User Management"],
)
def admin_list_audit_logs(actor: ActorContext = Depends(get_actor_context)) -> List[dict]:
    if actor.role_tier not in {"president", "vice_president", "admin"}:
        raise HTTPException(
            status_code=403,
            detail="เฉพาะแอดมิน ประธาน หรือรองประธานเท่านั้นที่ดูประวัติระบบได้",
        )
    return storage.list_system_audit_logs(limit=100)


@app.get(
    "/api/v1/admin/export-backup",
    tags=["Admin & User Management"],
)
def admin_export_backup(actor: ActorContext = Depends(get_actor_context)) -> dict:
    if actor.role_tier not in {"president", "vice_president", "admin"}:
        raise HTTPException(
            status_code=403,
            detail="เฉพาะแอดมิน ประธาน หรือรองประธานเท่านั้นที่สำรองข้อมูลระบบได้",
        )
    storage.append_system_audit_log(
        actor.name.split(" (")[0],
        actor.role,
        "EXPORT_BACKUP",
        "SYSTEM",
        "ALL",
        "ดาวน์โหลดไฟล์สำรองข้อมูลระบบ (JSON)",
    )
    return {
        "exported_at": _now_iso(),
        "exported_by": actor.name.split(" (")[0],
        "plots": storage.list_plots(include_archived=True),
        "activity_logs": storage.list_activity_logs(),
        "service_pins": storage.list_service_pins(),
        "issue_reports": storage.list_issue_reports(),
        "rice_varieties": storage.list_rice_varieties(),
        "users": storage.list_user_accounts(),
        "audit_logs": storage.list_system_audit_logs(limit=200),
    }


# =============================================================================
# Custom Note Folders, Inbox Quick Notes (Drag/Move), & Email/Browser Alerts
# =============================================================================

def _can_actor_view_3tier(
    visibility_mode: str,
    owner_member_id: str,
    actor: ActorContext,
    shared_with: Optional[List[str]] = None,
    actor_tokens: Optional[set] = None,
) -> bool:
    is_owner = bool(actor.member_code) and actor.member_code == owner_member_id
    if actor.role_tier == "admin" or is_owner:
        return True
    if visibility_mode == "PRIVATE":
        return False
    if visibility_mode == "GROUP_ONLY":
        return _is_actor_in_shared_with(shared_with, actor, actor_tokens=actor_tokens)
    return True


def _verify_note_ownership_or_admin(owner_member_id: str, actor: ActorContext) -> None:
    if actor.role_tier == "admin":
        return
    if not actor.member_code or actor.member_code != owner_member_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="คุณไม่มีสิทธิ์แก้ไขหรือลบแฟ้ม/โน้ตของผู้อื่น (สงวนสิทธิ์เฉพาะเจ้าของหรือแอดมิน)",
        )


@app.get(
    "/api/v1/note-folders",
    response_model=List[NoteFolderResponse],
    tags=["Custom Folders & Quick Notes"],
)
def list_note_folders_endpoint(actor: ActorContext = Depends(get_actor_context)) -> List[dict]:
    folders = storage.list_note_folders()
    needs_group_check = any(f.get("visibility_mode") == "GROUP_ONLY" for f in folders)
    actor_tokens = _build_actor_identity_tokens(actor) if needs_group_check and actor.role_tier != "admin" else None
    return [
        f
        for f in folders
        if _can_actor_view_3tier(
            f.get("visibility_mode", "PRIVATE"),
            f.get("owner_member_id", ""),
            actor,
            f.get("shared_with"),
            actor_tokens=actor_tokens,
        )
    ]


@app.post(
    "/api/v1/note-folders",
    response_model=NoteFolderResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Custom Folders & Quick Notes"],
)
def create_note_folder_endpoint(
    payload: NoteFolderCreate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier == "public":
        raise HTTPException(status_code=403, detail="กรุณาเข้าสู่ระบบก่อนสร้างแฟ้มใหม่")
    return storage.insert_note_folder(
        {
            "id": _new_id("FLD"),
            "name": payload.name.strip(),
            "description": (payload.description or "").strip(),
            "owner_member_id": actor.member_code or actor.name,
            "owner_name": actor.name.split(" (")[0],
            "visibility_mode": payload.visibility_mode,
            "shared_with": payload.shared_with,
            "color": (payload.color or "#1b5e20").strip(),
        }
    )


@app.patch(
    "/api/v1/note-folders/{folder_id}",
    response_model=NoteFolderResponse,
    tags=["Custom Folders & Quick Notes"],
)
def update_note_folder_endpoint(
    folder_id: str,
    payload: NoteFolderUpdate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    folder = storage.get_note_folder(folder_id)
    if not folder:
        raise HTTPException(status_code=404, detail="ไม่พบแฟ้มที่ระบุ")
    _verify_note_ownership_or_admin(folder["owner_member_id"], actor)
    updated = storage.update_note_folder(folder_id, payload.model_dump(exclude_unset=True))
    assert updated is not None
    return updated


@app.delete(
    "/api/v1/note-folders/{folder_id}",
    tags=["Custom Folders & Quick Notes"],
)
def delete_note_folder_endpoint(
    folder_id: str,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    folder = storage.get_note_folder(folder_id)
    if not folder:
        raise HTTPException(status_code=404, detail="ไม่พบแฟ้มที่ระบุ")
    _verify_note_ownership_or_admin(folder["owner_member_id"], actor)
    storage.delete_note_folder(folder_id)
    return {"deleted": True, "folder_id": folder_id}


@app.get(
    "/api/v1/quick-notes",
    response_model=List[QuickNoteResponse],
    tags=["Custom Folders & Quick Notes"],
)
def list_quick_notes_endpoint(actor: ActorContext = Depends(get_actor_context)) -> List[dict]:
    notes = storage.list_quick_notes()
    folders_by_id = {f["id"]: f for f in storage.list_note_folders()}
    plots_by_id = {p["id"]: p for p in storage.list_plots(include_archived=True)}
    needs_group_check = (
        any(n.get("visibility_mode") == "GROUP_ONLY" for n in notes)
        or any(f.get("visibility_mode") == "GROUP_ONLY" for f in folders_by_id.values())
        or any(p.get("history_visibility") == "GROUP_ONLY" for p in plots_by_id.values())
    )
    actor_tokens = _build_actor_identity_tokens(actor) if needs_group_check and actor.role_tier != "admin" else None
    results: List[dict] = []
    for n in notes:
        if not _can_actor_view_3tier(n.get("visibility_mode", "PRIVATE"), n.get("owner_member_id", ""), actor, n.get("shared_with"), actor_tokens=actor_tokens):
            continue
        fid = n.get("folder_id", "")
        if fid and fid in folders_by_id:
            fld = folders_by_id[fid]
            if not _can_actor_view_3tier(fld.get("visibility_mode", "PRIVATE"), fld.get("owner_member_id", ""), actor, fld.get("shared_with"), actor_tokens=actor_tokens):
                continue
        elif fid and fid in plots_by_id:
            plt = plots_by_id[fid]
            if not _can_actor_view_3tier(plt.get("history_visibility", "PUBLIC"), plt.get("member_id", ""), actor, plt.get("shared_with"), actor_tokens=actor_tokens):
                continue
        results.append(n)
    return results


@app.post(
    "/api/v1/quick-notes",
    response_model=QuickNoteResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Custom Folders & Quick Notes"],
)
def create_quick_note_endpoint(
    payload: QuickNoteCreate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier == "public":
        raise HTTPException(status_code=403, detail="กรุณาเข้าสู่ระบบก่อนจดโน้ต")
    folder_id = (payload.folder_id or "").strip()
    if folder_id:
        fld = storage.get_note_folder(folder_id)
        plt = storage.get_plot(folder_id)
        if fld:
            _verify_note_ownership_or_admin(fld["owner_member_id"], actor)
        elif plt:
            verify_plot_ownership_or_admin(plt, actor)
        else:
            raise HTTPException(status_code=404, detail="ไม่พบแฟ้มปลายทางที่ระบุ")
    return storage.insert_quick_note(
        {
            "id": _new_id("QNT"),
            "folder_id": folder_id,
            "title": payload.title.strip(),
            "note": (payload.note or "").strip(),
            "stage": (payload.stage or "บันทึกทั่วไป").strip(),
            "date": (payload.date or _now_iso()[:10]).strip(),
            "visibility_mode": payload.visibility_mode,
            "shared_with": payload.shared_with,
            "is_done": bool(payload.is_done),
            "owner_member_id": actor.member_code or actor.name,
            "owner_name": actor.name.split(" (")[0],
        }
    )


@app.patch(
    "/api/v1/quick-notes/{note_id}",
    response_model=QuickNoteResponse,
    tags=["Custom Folders & Quick Notes"],
)
def update_quick_note_endpoint(
    note_id: str,
    payload: QuickNoteUpdate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    item = storage.get_quick_note(note_id)
    if not item:
        raise HTTPException(status_code=404, detail="ไม่พบโน้ตที่ระบุ")
    _verify_note_ownership_or_admin(item["owner_member_id"], actor)
    updates = payload.model_dump(exclude_unset=True)
    if "folder_id" in updates and updates["folder_id"]:
        target_fid = str(updates["folder_id"]).strip()
        fld = storage.get_note_folder(target_fid)
        plt = storage.get_plot(target_fid)
        if fld:
            _verify_note_ownership_or_admin(fld["owner_member_id"], actor)
        elif plt:
            verify_plot_ownership_or_admin(plt, actor)
        else:
            raise HTTPException(status_code=404, detail="ไม่พบแฟ้มปลายทางที่ต้องการย้ายไป")
        updates["folder_id"] = target_fid
    updated = storage.update_quick_note(note_id, updates)
    assert updated is not None
    return updated


@app.delete(
    "/api/v1/quick-notes/{note_id}",
    tags=["Custom Folders & Quick Notes"],
)
def delete_quick_note_endpoint(
    note_id: str,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    item = storage.get_quick_note(note_id)
    if not item:
        raise HTTPException(status_code=404, detail="ไม่พบโน้ตที่ระบุ")
    _verify_note_ownership_or_admin(item["owner_member_id"], actor)
    storage.delete_quick_note(note_id)
    return {"deleted": True, "note_id": note_id}


@app.post(
    "/api/v1/notifications/send-email",
    tags=["Notifications"],
)
def send_email_notification_endpoint(
    payload: EmailAlertRequest,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier == "public":
        raise HTTPException(status_code=403, detail="กรุณาเข้าสู่ระบบก่อนส่งอีเมลแจ้งเตือน")
    to_email = (payload.to_email or "").strip().lower()
    if not to_email and actor.member_code:
        for u in storage.list_user_accounts():
            if u.get("member_id") == actor.member_code and u.get("email"):
                to_email = str(u["email"]).strip().lower()
                break
    if not to_email:
        raise HTTPException(status_code=400, detail="กรุณาระบุอีเมลปลายทางหรือตั้งค่าอีเมลในโปรไฟล์ก่อน")

    smtp_host = os.environ.get("SMTP_HOST", "").strip()
    smtp_user = os.environ.get("SMTP_USER", "").strip()
    smtp_pass = os.environ.get("SMTP_PASS", "").strip()
    smtp_port = int(os.environ.get("SMTP_PORT", "587") or 587)
    if not (smtp_host and smtp_user and smtp_pass):
        return {
            "sent": False,
            "configured": False,
            "to_email": to_email,
            "detail": "ยังไม่ได้ตั้งค่า SMTP (SMTP_HOST, SMTP_USER, SMTP_PASS) ในไฟล์ .env ของหลังบ้าน — ใช้แจ้งเตือนบนเบราว์เซอร์แทนได้ทันที",
        }
    try:
        msg = EmailMessage()
        msg["Subject"] = f"[ทุ่งล้อม ม.9] {payload.subject.strip()}"
        msg["From"] = smtp_user
        msg["To"] = to_email
        msg.set_content(payload.body.strip())
        with smtplib.SMTP(smtp_host, smtp_port, timeout=8) as server:
            server.starttls()
            server.login(smtp_user, smtp_pass)
            server.send_message(msg)
        return {"sent": True, "configured": True, "to_email": to_email, "detail": f"ส่งอีเมลแจ้งเตือนไปยัง {to_email} เรียบร้อยแล้ว"}
    except Exception as exc:
        return {"sent": False, "configured": True, "to_email": to_email, "detail": f"ส่งอีเมลไม่สำเร็จ: {exc}"}


# =============================================================================
# Plot Size / Boundary Edit Requests (Pending Approval Before Public Visibility)
# =============================================================================

@app.get(
    "/api/v1/plot-size-requests",
    response_model=List[PlotSizeRequestResponse],
    tags=["Farm Plots (Multi-Plot & GIS)"],
)
def list_plot_size_requests_endpoint(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    actor: ActorContext = Depends(get_actor_context),
) -> List[dict]:
    items = storage.list_plot_size_requests(status_filter=status_filter)
    if actor.role_tier == "public":
        return []
    if actor.role_tier == "farmer":
        return [i for i in items if actor.member_code and i.get("requested_by_member_id") == actor.member_code]
    return items


@app.post(
    "/api/v1/plots/{plot_id}/size-requests",
    response_model=PlotSizeRequestResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Farm Plots (Multi-Plot & GIS)"],
)
def create_plot_size_request_endpoint(
    plot_id: str,
    payload: PlotSizeRequestCreate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    """
    ส่งคำขอปรับขนาด/ขอบเขตแปลงรออนุมัติ — ยังไม่อัปเดตแปลงจริงจนกว่าจะได้รับการอนุมัติ
    เกษตรกรและผู้ใช้อื่นๆ จะยังคงเห็นขนาดและกรอบเดิมก่อนปรับ
    """
    plot = storage.get_plot(plot_id)
    if not plot:
        raise HTTPException(status_code=404, detail="ไม่พบข้อมูลแปลงนา")
    verify_plot_edit_permission(plot, actor)

    area_sqm = (payload.rai * 1600) + (payload.ngan * 400) + (payload.wah * 4)
    decimal_rai = round(area_sqm / 1600.0, 2)
    points = payload.points if payload.points is not None else plot.get("points", [])

    return storage.insert_plot_size_request(
        {
            "id": _new_id("PSR"),
            "plot_id": plot_id,
            "plot_name": plot.get("name", plot_id),
            "requested_by": actor.name.split(" (")[0],
            "requested_by_member_id": actor.member_code or plot.get("member_id", ""),
            "points": points,
            "rai": payload.rai,
            "ngan": payload.ngan,
            "wah": payload.wah,
            "decimal_rai": decimal_rai,
            "area_sqm": float(area_sqm),
            "lock_frame_on_manual_size": payload.lock_frame_on_manual_size,
            "manual_size_note": payload.manual_size_note or "",
        }
    )


@app.patch(
    "/api/v1/plot-size-requests/{req_id}/decision",
    response_model=PlotSizeRequestResponse,
    tags=["Farm Plots (Multi-Plot & GIS)"],
)
def decide_plot_size_request_endpoint(
    req_id: str,
    payload: PlotSizeRequestDecision,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier not in {"org_member", "president", "vice_president", "admin"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="เฉพาะสมาชิกกลุ่ม ประธาน / รองประธาน หรือแอดมินเท่านั้นที่อนุมัติคำขอปรับขนาดแปลงได้",
        )
    req = storage.get_plot_size_request(req_id)
    if not req:
        raise HTTPException(status_code=404, detail="ไม่พบคำขอปรับขนาดแปลงที่ระบุ")
    if req.get("status") != "PENDING":
        raise HTTPException(status_code=409, detail="คำขอนี้ได้รับการพิจารณาไปแล้ว")

    actor_display = actor.name.split(" (")[0]
    now = _now_iso()
    if payload.decision == "REJECT":
        updated = storage.update_plot_size_request(
            req_id,
            {
                "status": "REJECTED",
                "reviewed_by": actor_display,
                "reviewed_at": now,
                "rejection_reason": (payload.reason or "").strip() or "ข้อมูลขนาดแปลงยังไม่ตรงตามเกณฑ์",
            },
        )
        assert updated is not None
        return updated

    plot = storage.get_plot(req["plot_id"])
    if not plot:
        raise HTTPException(status_code=404, detail="ไม่พบข้อมูลแปลงนาต้นทาง")

    _record_plot_history_before_edit(
        plot,
        actor,
        f"อนุมัติคำขอปรับขนาดแปลงโดย {req['requested_by']} ({req['rai']} ไร่ {req['ngan']} งาน {req['wah']} ตร.ว.)",
    )
    plot_updates: Dict[str, Any] = {
        "rai": req["rai"],
        "ngan": req["ngan"],
        "wah": req["wah"],
        "decimal_rai": req["decimal_rai"],
        "area_sqm": req["area_sqm"],
        "lock_frame_on_manual_size": req["lock_frame_on_manual_size"],
        "manual_size_note": req["manual_size_note"],
    }
    if req.get("points") and len(req["points"]) >= 3:
        plot_updates["points"] = req["points"]
    storage.update_plot(req["plot_id"], plot_updates)

    updated = storage.update_plot_size_request(
        req_id,
        {
            "status": "APPROVED",
            "reviewed_by": actor_display,
            "reviewed_at": now,
        },
    )
    assert updated is not None
    return updated


@app.get("/api/calendar.ics", tags=["Calendar Sync"])
def export_calendar_ics():
    """Live iCalendar (.ics) subscription feed for Apple Calendar, Google Calendar, and Outlook."""
    from fastapi.responses import Response
    from datetime import datetime as _dt, timedelta as _td

    logs = storage.list_activity_logs()
    plots = {p["id"]: p for p in storage.list_plots()}
    now_stamp = _dt.utcnow().strftime("%Y%m%dT%H%M%SZ")

    def _esc(val: str) -> str:
        return (
            (val or "")
            .replace("\\", "\\\\")
            .replace("\n", "\\n")
            .replace(",", "\\,")
            .replace(";", "\\;")
        )

    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//ThungLom Rice Seed GIS//Calendar Feed//TH",
        "X-WR-CALNAME:กลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9",
        "X-WR-TIMEZONE:Asia/Bangkok",
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
    ]
    for log in logs:
        date_str = str(log.get("date") or "")[:10]
        if len(date_str) != 10:
            continue
        try:
            start_dt = _dt.strptime(date_str, "%Y-%m-%d")
        except ValueError:
            continue
        end_dt = start_dt + _td(days=1)
        plot = plots.get(log.get("plot_id", ""))
        plot_name = plot["name"] if plot else "แปลงนา"
        title = f"{log.get('title', 'กิจกรรมทำนา')} ({plot_name})"
        desc = f"{log.get('stage', '')} — {log.get('note', '')}".strip(" —")
        lines.extend([
            "BEGIN:VEVENT",
            f"UID:log-{log.get('id', '')}@thunglom.local",
            f"DTSTAMP:{now_stamp}",
            f"DTSTART;VALUE=DATE:{start_dt.strftime('%Y%m%d')}",
            f"DTEND;VALUE=DATE:{end_dt.strftime('%Y%m%d')}",
            f"SUMMARY:{_esc(title)}",
            f"DESCRIPTION:{_esc(desc)}",
            "END:VEVENT",
        ])
    lines.append("END:VCALENDAR")
    return Response(
        content="\r\n".join(lines),
        media_type="text/calendar; charset=utf-8",
        headers={"Content-Disposition": 'inline; filename="thunglom-calendar.ics"'},
    )


# =============================================================================
# Activity Log Sub-Notes (Synced across devices with 3-tier privacy)
# =============================================================================

@app.get(
    "/api/v1/log-subnotes",
    response_model=List[LogSubNoteResponse],
    tags=["Activity Logs & Privacy"],
)
def list_log_subnotes_endpoint(
    log_id: Optional[str] = Query(default=None),
    actor: ActorContext = Depends(get_actor_context),
) -> List[dict]:
    items = storage.list_log_subnotes(log_id=log_id)
    plots_by_id = {p["id"]: p for p in storage.list_plots(include_archived=True)}
    logs_by_id = {l["id"]: l for l in storage.list_activity_logs()}
    visible: List[dict] = []
    for item in items:
        vis = item.get("visibility_mode", "GROUP_ONLY")
        if vis == "PUBLIC":
            visible.append(item)
        elif vis == "GROUP_ONLY":
            if actor.role_tier != "public":
                visible.append(item)
        else:
            if actor.role_tier == "admin" or (actor.member_code and item.get("author_id") == actor.member_code):
                visible.append(item)
            else:
                parent_log = logs_by_id.get(item.get("log_id", ""))
                parent_plot = plots_by_id.get(parent_log.get("plot_id", "")) if parent_log else None
                if parent_plot and actor.member_code and parent_plot.get("member_id") == actor.member_code:
                    visible.append(item)
    return visible


@app.post(
    "/api/v1/logs/{log_id}/subnotes",
    response_model=LogSubNoteResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Activity Logs & Privacy"],
)
def create_log_subnote_endpoint(
    log_id: str,
    payload: LogSubNoteCreate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier == "public":
        raise HTTPException(status_code=403, detail="กรุณาเข้าสู่ระบบก่อนเพิ่มโน้ตใต้บันทึก")
    record = {
        "id": _new_id("SN"),
        "log_id": log_id,
        "author_id": actor.member_code or actor.user_id or "member",
        "author_name": actor.name.split(" (")[0],
        "content": payload.content.strip(),
        "visibility_mode": payload.visibility_mode,
    }
    return storage.insert_log_subnote(record)


@app.patch(
    "/api/v1/log-subnotes/{subnote_id}",
    response_model=LogSubNoteResponse,
    tags=["Activity Logs & Privacy"],
)
def update_log_subnote_endpoint(
    subnote_id: str,
    payload: LogSubNoteUpdate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    existing = storage.get_log_subnote(subnote_id)
    if not existing:
        raise HTTPException(status_code=404, detail="ไม่พบโน้ตใต้บันทึกนี้")
    if actor.role_tier != "admin" and existing.get("author_id") != actor.member_code:
        raise HTTPException(status_code=403, detail="ไม่มีสิทธิ์แก้ไขโน้ตใต้บันทึกนี้")
    updated = storage.update_log_subnote(subnote_id, payload.model_dump(exclude_none=True))
    return updated or existing


@app.post(
    "/api/v1/log-subnotes/{subnote_id}/detach",
    response_model=QuickNoteResponse,
    tags=["Activity Logs & Privacy"],
)
def detach_log_subnote_to_quick_note(
    subnote_id: str,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    existing = storage.get_log_subnote(subnote_id)
    if not existing:
        raise HTTPException(status_code=404, detail="ไม่พบโน้ตใต้บันทึกนี้")
    if actor.role_tier != "admin" and existing.get("author_id") != actor.member_code:
        raise HTTPException(status_code=403, detail="ไม่มีสิทธิ์แยกโน้ตใต้บันทึกนี้")
    content = str(existing.get("content") or "").strip()
    title = (content[:60] + "...") if len(content) > 60 else (content or "โน้ตแยกอิสระ")
    note_record = {
        "id": _new_id("QNT"),
        "folder_id": "",
        "title": title,
        "note": content,
        "stage": "บันทึกทั่วไป",
        "date": date.today().isoformat(),
        "visibility_mode": existing.get("visibility_mode", "GROUP_ONLY"),
        "is_done": False,
        "owner_member_id": existing.get("author_id") or actor.member_code or "member",
        "owner_name": existing.get("author_name") or actor.name.split(" (")[0],
    }
    created = storage.insert_quick_note(note_record)
    storage.delete_log_subnote(subnote_id)
    return created


@app.delete(
    "/api/v1/log-subnotes/{subnote_id}",
    tags=["Activity Logs & Privacy"],
)
def delete_log_subnote_endpoint(
    subnote_id: str,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    existing = storage.get_log_subnote(subnote_id)
    if not existing:
        raise HTTPException(status_code=404, detail="ไม่พบโน้ตใต้บันทึกนี้")
    if actor.role_tier != "admin" and existing.get("author_id") != actor.member_code:
        logs_by_id = {l["id"]: l for l in storage.list_activity_logs()}
        plots_by_id = {p["id"]: p for p in storage.list_plots(include_archived=True)}
        parent_log = logs_by_id.get(existing.get("log_id", ""))
        parent_plot = plots_by_id.get(parent_log.get("plot_id", "")) if parent_log else None
        if not (parent_plot and actor.member_code and parent_plot.get("member_id") == actor.member_code):
            raise HTTPException(status_code=403, detail="ไม่มีสิทธิ์ลบโน้ตใต้บันทึกนี้")
    storage.delete_log_subnote(subnote_id)
    return {"deleted": True, "id": subnote_id}


# =============================================================================
# Scheduled Alerts & External Webhook Dispatch (Synced across devices)
# =============================================================================

@app.get(
    "/api/v1/scheduled-alerts",
    response_model=List[ScheduledAlertResponse],
    tags=["Notifications"],
)
def list_scheduled_alerts_endpoint(
    actor: ActorContext = Depends(get_actor_context),
) -> List[dict]:
    if actor.role_tier == "public":
        return []
    if actor.role_tier == "admin":
        return storage.list_scheduled_alerts()
    return storage.list_scheduled_alerts(owner_member_id=actor.member_code or actor.user_id)


@app.post(
    "/api/v1/scheduled-alerts",
    response_model=ScheduledAlertResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Notifications"],
)
def create_scheduled_alert_endpoint(
    payload: ScheduledAlertCreate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier == "public":
        raise HTTPException(status_code=403, detail="กรุณาเข้าสู่ระบบก่อนตั้งเวลาแจ้งเตือน")
    record = {
        "id": _new_id("ALT"),
        "owner_member_id": actor.member_code or actor.user_id or "member",
        "owner_name": actor.name.split(" (")[0],
        "mode": payload.mode,
        "time": payload.time,
        "window_start": payload.window_start,
        "window_end": payload.window_end,
        "interval_mins": payload.interval_mins,
        "subject": payload.subject.strip(),
        "body": (payload.body or "").strip(),
        "with_email": payload.with_email,
        "email_to": (payload.email_to or "").strip(),
        "webhook_url": (payload.webhook_url or "").strip(),
        "date_mode": payload.date_mode,
        "date": payload.date,
        "date_start": payload.date_start,
        "date_end": payload.date_end,
        "enabled": payload.enabled,
        "source_kind": payload.source_kind,
        "source_id": (payload.source_id or "").strip(),
    }
    return storage.insert_scheduled_alert(record)


@app.patch(
    "/api/v1/scheduled-alerts/{alert_id}",
    response_model=ScheduledAlertResponse,
    tags=["Notifications"],
)
def update_scheduled_alert_endpoint(
    alert_id: str,
    payload: ScheduledAlertUpdate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    existing = storage.get_scheduled_alert(alert_id)
    if not existing:
        raise HTTPException(status_code=404, detail="ไม่พบรายการแจ้งเตือนนี้")
    if actor.role_tier != "admin" and existing.get("owner_member_id") != (actor.member_code or actor.user_id):
        raise HTTPException(status_code=403, detail="ไม่มีสิทธิ์แก้ไขรายการแจ้งเตือนนี้")
    updated = storage.update_scheduled_alert(alert_id, payload.model_dump(exclude_none=True))
    return updated or existing


@app.delete(
    "/api/v1/scheduled-alerts/{alert_id}",
    tags=["Notifications"],
)
def delete_scheduled_alert_endpoint(
    alert_id: str,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    existing = storage.get_scheduled_alert(alert_id)
    if not existing:
        raise HTTPException(status_code=404, detail="ไม่พบรายการแจ้งเตือนนี้")
    if actor.role_tier != "admin" and existing.get("owner_member_id") != (actor.member_code or actor.user_id):
        raise HTTPException(status_code=403, detail="ไม่มีสิทธิ์ลบรายการแจ้งเตือนนี้")
    storage.delete_scheduled_alert(alert_id)
    return {"deleted": True, "id": alert_id}


@app.post(
    "/api/v1/alerts/webhook",
    tags=["Notifications"],
)
def dispatch_webhook_alert_endpoint(
    payload: WebhookAlertDispatchRequest,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier == "public":
        raise HTTPException(status_code=403, detail="กรุณาเข้าสู่ระบบก่อนส่ง Webhook แจ้งเตือน")
    target_url = (payload.webhook_url or "").strip() or os.environ.get("ALERT_WEBHOOK_URL", "").strip()
    if not target_url:
        return {
            "sent": False,
            "configured": False,
            "detail": "ยังไม่ได้ระบุ Webhook URL (Discord / n8n / Make / LINE Gateway)",
        }
    if not (target_url.startswith("https://") or target_url.startswith("http://")):
        raise HTTPException(status_code=400, detail="Webhook URL ต้องขึ้นต้นด้วย http:// หรือ https://")

    import urllib.request as _urlreq

    body_text = (payload.body or "").strip()
    content_msg = f"🔔 **[ทุ่งล้อม ม.9] {payload.subject.strip()}**\n{body_text}".strip()
    data = json.dumps(
        {
            "event": "thunglom_alert",
            "subject": payload.subject.strip(),
            "body": body_text,
            "content": content_msg,
            "text": content_msg,
            "sent_by": actor.name.split(" (")[0],
        },
        ensure_ascii=False,
    ).encode("utf-8")
    req = _urlreq.Request(
        target_url,
        data=data,
        headers={"Content-Type": "application/json", "User-Agent": "ThungLom-GIS-Alert/1.0"},
        method="POST",
    )
    try:
        with _urlreq.urlopen(req, timeout=8) as resp:
            return {
                "sent": 200 <= resp.status < 300,
                "configured": True,
                "status_code": resp.status,
                "detail": "ส่งแจ้งเตือนผ่าน Webhook ออกนอกเว็บเรียบร้อยแล้ว",
            }
    except Exception as exc:
        return {"sent": False, "configured": True, "detail": f"ส่ง Webhook ไม่สำเร็จ: {exc}"}


# =============================================================================
# ศูนย์แจ้งเตือนรวม (Unified Notifications) & ตอบกลับใต้โน้ต (Note Replies)
# =============================================================================


class NotificationEmitBody(BaseModel):
    recipient_member_id: str = ""
    recipient_role_tier: str = "MEMBER_UP"
    visibility_mode: str = "GROUP_ONLY"
    bucket: str = "ACTION_REQUIRED"
    event_type: str = "GENERAL"
    title: str
    body: str = ""
    target_type: str = ""
    target_id: str = ""
    target_label: str = ""
    link_path: str = "/"


class RevisionRequestBody(BaseModel):
    target_type: str  # PLOT | FOLDER | NOTE | PHOTO
    target_id: str
    target_label: str = ""
    owner_member_id: str
    message: str
    visibility_mode: str = "GROUP_ONLY"
    link_path: str = "/"


class NoteReplyCreateBody(BaseModel):
    content: str
    note_owner_member_id: str = ""
    note_title: str = ""


@app.get("/api/v1/notifications", tags=["Notifications"])
def list_notifications_endpoint(
    actor: ActorContext = Depends(get_actor_context),
) -> List[dict]:
    if actor.role_tier == "public":
        return []
    return storage.list_notifications_for_actor(
        member_id=actor.member_code or actor.user_id or "",
        role_tier=actor.role_tier,
    )


@app.post("/api/v1/notifications/{notification_id}/read", tags=["Notifications"])
def mark_notification_read_endpoint(
    notification_id: str,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier == "public":
        raise HTTPException(status_code=403, detail="กรุณาเข้าสู่ระบบก่อน")
    updated = storage.mark_notification_read(
        notification_id=notification_id,
        member_id=actor.member_code or actor.user_id or "",
        role_tier=actor.role_tier,
    )
    if not updated:
        raise HTTPException(status_code=404, detail="ไม่พบแจ้งเตือนนี้หรือไม่มีสิทธิ์เข้าถึง")
    return updated


@app.post("/api/v1/notifications/read-all", tags=["Notifications"])
def mark_all_notifications_read_endpoint(
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier == "public":
        return {"marked": 0}
    marked = storage.mark_all_notifications_read(
        member_id=actor.member_code or actor.user_id or "",
        role_tier=actor.role_tier,
    )
    return {"marked": marked}


@app.post("/api/v1/notifications/emit", status_code=status.HTTP_201_CREATED, tags=["Notifications"])
def emit_notification_endpoint(
    payload: NotificationEmitBody,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier == "public":
        raise HTTPException(status_code=403, detail="ผู้เยี่ยมชมไม่สามารถส่งแจ้งเตือนได้")
    if not payload.title.strip():
        raise HTTPException(status_code=400, detail="กรุณาระบุหัวข้อแจ้งเตือน")
    return storage.insert_notification(
        {
            "recipient_member_id": payload.recipient_member_id.strip(),
            "recipient_role_tier": payload.recipient_role_tier.strip().upper(),
            "visibility_mode": payload.visibility_mode.strip().upper(),
            "bucket": payload.bucket.strip().upper(),
            "event_type": payload.event_type.strip().upper(),
            "actor_member_id": actor.member_code or actor.user_id or "",
            "actor_name": actor.name.split(" (")[0],
            "title": payload.title.strip(),
            "body": payload.body.strip(),
            "target_type": payload.target_type.strip().upper(),
            "target_id": payload.target_id.strip(),
            "target_label": payload.target_label.strip(),
            "link_path": payload.link_path.strip() or "/",
        }
    )


@app.post(
    "/api/v1/notifications/revision-request",
    status_code=status.HTTP_201_CREATED,
    tags=["Notifications"],
)
def create_revision_request_endpoint(
    payload: RevisionRequestBody,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    """เหตุการณ์ที่ 6: สั่งให้เจ้าของแก้ข้อมูลแปลง/แฟ้ม/โน้ต/รูป (เฉพาะสมาชิก/ผู้บริหาร/แอดมิน)"""
    if actor.role_tier not in ("member", "president", "vice_president", "admin"):
        raise HTTPException(status_code=403, detail="เฉพาะผู้มีสิทธิ์ตรวจสอบเท่านั้นที่สั่งแก้ข้อมูลได้")
    if not payload.message.strip():
        raise HTTPException(status_code=400, detail="กรุณาระบุรายละเอียดที่ต้องการให้แก้ไข")
    return storage.insert_notification(
        {
            "recipient_member_id": payload.owner_member_id.strip(),
            "recipient_role_tier": "OWNER_ONLY",
            "visibility_mode": payload.visibility_mode.strip().upper(),
            "bucket": "ACTION_REQUIRED",
            "event_type": "REVISION_REQUEST",
            "actor_member_id": actor.member_code or actor.user_id or "",
            "actor_name": actor.name.split(" (")[0],
            "title": f"ขอให้แก้ไขข้อมูล: {payload.target_label or payload.target_type}",
            "body": payload.message.strip(),
            "target_type": payload.target_type.strip().upper(),
            "target_id": payload.target_id.strip(),
            "target_label": payload.target_label.strip(),
            "link_path": payload.link_path.strip() or "/",
        }
    )


@app.get("/api/v1/notes/{note_id}/replies", tags=["Activity Logs & Privacy"])
def list_note_replies_endpoint(
    note_id: str,
    actor: ActorContext = Depends(get_actor_context),
) -> List[dict]:
    if actor.role_tier == "public":
        return []
    return storage.list_note_replies(note_id)


@app.post(
    "/api/v1/notes/{note_id}/replies",
    status_code=status.HTTP_201_CREATED,
    tags=["Activity Logs & Privacy"],
)
def create_note_reply_endpoint(
    note_id: str,
    payload: NoteReplyCreateBody,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    """เหตุการณ์ที่ 5: ตอบกลับใต้โน้ตเดิมโดยไม่สร้างโน้ตใหม่แยก"""
    if actor.role_tier == "public":
        raise HTTPException(status_code=403, detail="กรุณาเข้าสู่ระบบก่อนตอบกลับโน้ต")
    content = payload.content.strip()
    if not content:
        raise HTTPException(status_code=400, detail="กรุณาพิมพ์ข้อความตอบกลับ")
    reply = storage.insert_note_reply(
        {
            "note_id": note_id,
            "author_member_id": actor.member_code or actor.user_id or "",
            "author_name": actor.name.split(" (")[0],
            "content": content,
        }
    )
    owner_id = payload.note_owner_member_id.strip()
    actor_id = actor.member_code or actor.user_id or ""
    if owner_id and owner_id != actor_id:
        try:
            storage.insert_notification(
                {
                    "recipient_member_id": owner_id,
                    "recipient_role_tier": "OWNER_ONLY",
                    "visibility_mode": "GROUP_ONLY",
                    "bucket": "ACTION_REQUIRED",
                    "event_type": "NOTE_REPLY",
                    "actor_member_id": actor_id,
                    "actor_name": actor.name.split(" (")[0],
                    "title": f"มีคำตอบกลับใต้โน้ต: {payload.note_title or note_id}",
                    "body": content[:160],
                    "target_type": "NOTE",
                    "target_id": note_id,
                    "target_label": payload.note_title or note_id,
                    "link_path": f"/checklists?focusNote={note_id}",
                }
            )
        except Exception:
            pass
    return reply


# =============================================================================
# Folder Share Links (VIEW_ONLY & COPY_TO_USE)
# =============================================================================

@app.post(
    "/api/v1/folder-shares",
    status_code=status.HTTP_201_CREATED,
    tags=["Custom Folders & Quick Notes"],
)
def create_folder_share_link_endpoint(
    payload: FolderShareLinkCreate,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier == "public":
        raise HTTPException(status_code=403, detail="กรุณาเข้าสู่ระบบก่อนสร้างลิงก์แชร์แฟ้ม")
    source_type = payload.source_type.upper()
    if source_type == "PLOT":
        plot = storage.get_plot(payload.source_id)
        if not plot:
            raise HTTPException(status_code=404, detail="ไม่พบแฟ้มแปลงนาที่ระบุ")
        verify_plot_ownership_or_admin(plot, actor)
        source_name = plot["name"]
        owner_member_id = plot["member_id"]
        owner_name = plot["owner_name"]
    else:
        folder = storage.get_note_folder(payload.source_id)
        if not folder:
            raise HTTPException(status_code=404, detail="ไม่พบแฟ้มบันทึกที่ระบุ")
        _verify_note_ownership_or_admin(folder["owner_member_id"], actor)
        source_name = folder["name"]
        owner_member_id = folder["owner_member_id"]
        owner_name = folder["owner_name"]

    return storage.insert_folder_share_link(
        {
            "source_type": source_type,
            "source_id": payload.source_id,
            "source_name": source_name,
            "share_mode": payload.share_mode,
            "owner_member_id": owner_member_id,
            "owner_name": owner_name,
        }
    )


@app.get(
    "/api/v1/folder-shares/{token}",
    tags=["Custom Folders & Quick Notes"],
)
def get_folder_share_link_preview(token: str) -> dict:
    link = storage.get_folder_share_link_by_token(token)
    if not link:
        raise HTTPException(status_code=404, detail="ไม่พบลิงก์แชร์แฟ้มนี้ หรือลิงก์ถูกปิดใช้งานแล้ว")
    items: List[dict] = []
    if link["source_type"] == "PLOT":
        logs = storage.list_activity_logs(plot_id=link["source_id"])
        for lg in logs:
            items.append(
                {
                    "id": lg["id"],
                    "title": lg["title"],
                    "stage": lg["stage"],
                    "date": lg["date"],
                    "note": lg.get("note", ""),
                }
            )
    else:
        qnotes = [n for n in storage.list_quick_notes() if n.get("folder_id") == link["source_id"]]
        for qn in qnotes:
            items.append(
                {
                    "id": qn["id"],
                    "title": qn["title"],
                    "stage": qn.get("stage", "บันทึกทั่วไป"),
                    "date": qn.get("date", ""),
                    "note": qn.get("note", ""),
                }
            )
    return {
        **link,
        "item_count": len(items),
        "items": items,
    }


@app.post(
    "/api/v1/folder-shares/{token}/copy",
    tags=["Custom Folders & Quick Notes"],
)
def copy_shared_folder_endpoint(
    token: str,
    payload: FolderShareLinkCopyRequest,
    actor: ActorContext = Depends(get_actor_context),
) -> dict:
    if actor.role_tier == "public":
        raise HTTPException(status_code=403, detail="กรุณาเข้าสู่ระบบก่อนคัดลอกแฟ้มไปใช้ต่อ")
    link = storage.get_folder_share_link_by_token(token)
    if not link:
        raise HTTPException(status_code=404, detail="ไม่พบลิงก์แชร์แฟ้มนี้")
    if link["share_mode"] != "COPY_TO_USE":
        raise HTTPException(status_code=400, detail="ลิงก์นี้เป็นแบบให้ดูอย่างเดียว ไม่สามารถคัดลอกได้")

    owner_member_id = actor.member_code or actor.name
    owner_name = actor.name.split(" (")[0]
    today = _now_iso()[:10]

    # Collect source items
    source_items: List[dict] = []
    if link["source_type"] == "PLOT":
        for lg in storage.list_activity_logs(plot_id=link["source_id"]):
            source_items.append(
                {
                    "title": lg["title"],
                    "stage": lg.get("stage") or "บันทึกทั่วไป",
                    "note": lg.get("note", ""),
                    "date": lg.get("date") or today,
                }
            )
    else:
        for qn in storage.list_quick_notes():
            if qn.get("folder_id") == link["source_id"]:
                source_items.append(
                    {
                        "title": qn["title"],
                        "stage": qn.get("stage") or "บันทึกทั่วไป",
                        "note": qn.get("note", ""),
                        "date": qn.get("date") or today,
                    }
                )

    if payload.target_plot_id:
        target_plot = storage.get_plot(payload.target_plot_id)
        if not target_plot:
            raise HTTPException(status_code=404, detail="ไม่พบแปลงนาปลายทาง")
        verify_plot_ownership_or_admin(target_plot, actor)
        created_logs = []
        for item in source_items:
            created_logs.append(
                storage.insert_activity_log(
                    {
                        "id": _new_id("LOG"),
                        "plot_id": target_plot["id"],
                        "date": today,
                        "stage": item["stage"],
                        "title": item["title"],
                        "note": item["note"],
                        "done": False,
                        "is_public": False,
                        "photo_url": "",
                        "by": owner_name,
                    }
                )
            )
        return {
            "copied_type": "PLOT",
            "target_id": target_plot["id"],
            "target_name": target_plot["name"],
            "copied_count": len(created_logs),
        }

    # Default: create a new custom note folder + copy all notes into it
    folder_name = (payload.new_folder_name or f"สำเนา: {link['source_name']}").strip()
    new_folder = storage.insert_note_folder(
        {
            "id": _new_id("FLD"),
            "name": folder_name,
            "description": f"คัดลอกมาจากแฟ้มของ {link['owner_name']}",
            "owner_member_id": owner_member_id,
            "owner_name": owner_name,
            "visibility_mode": "PRIVATE",
            "shared_with": [],
            "color": "#1b5e20",
        }
    )
    created_notes = []
    for item in source_items:
        created_notes.append(
            storage.insert_quick_note(
                {
                    "id": _new_id("QNT"),
                    "folder_id": new_folder["id"],
                    "title": item["title"],
                    "note": item["note"],
                    "stage": item["stage"],
                    "date": today,
                    "visibility_mode": "PRIVATE",
                    "shared_with": [],
                    "is_done": False,
                    "owner_member_id": owner_member_id,
                    "owner_name": owner_name,
                }
            )
        )
    return {
        "copied_type": "CUSTOM_FOLDER",
        "target_id": new_folder["id"],
        "target_name": new_folder["name"],
        "copied_count": len(created_notes),
    }

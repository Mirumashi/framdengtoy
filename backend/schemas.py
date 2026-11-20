"""
ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
Domain Schemas & Data Contracts (Pydantic v2)
"""

from typing import List, Literal, Optional
from pydantic import BaseModel, Field


RoleGroupType = Literal["ADMIN", "PRESIDENT", "VICE_PRESIDENT", "MEMBER", "FARMER"]
HistoryVisibilityMode = Literal["PUBLIC_ALL", "PRIVATE_ALL", "SELECTIVE"]
IssueTargetAudience = Literal["GROUP_ORG", "SYSTEM_ADMIN"]


class FarmPlotBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    member_id: str = Field(..., min_length=2, max_length=40)
    owner_name: str = Field(..., min_length=2, max_length=150)
    owner_role: str = Field(default="สมาชิกกลุ่ม", max_length=100)
    rice_variety: str = Field(default="RD43", max_length=40)
    color: str = Field(default="#059669", pattern=r"^#[0-9a-fA-F]{6}$")
    rai: int = Field(default=0, ge=0, le=1000)
    ngan: int = Field(default=0, ge=0, le=3)
    wah: int = Field(default=0, ge=0, le=99)
    decimal_rai: float = Field(default=0.0, ge=0.0)
    area_sqm: float = Field(default=0.0, ge=0.0)
    points: List[List[float]] = Field(..., min_length=3)
    lock_frame_on_manual_size: bool = Field(
        default=False,
        description="เมื่อเปิดใช้งาน การแก้ไขตัวเลขไร่-งาน-ตารางวาจะไม่บังคับย่อ/ขยายกรอบหมุดบนแผนที่",
    )
    manual_size_note: Optional[str] = Field(
        default="",
        max_length=500,
        description="หมายเหตุขนาดแปลงนาตามเอกสารสิทธิ์กรณีปักหมุดคลาดเคลื่อน",
    )
    history_visibility: HistoryVisibilityMode = Field(
        default="PUBLIC_ALL",
        description="การเปิดเผยบันทึกการทำนา: PUBLIC_ALL, PRIVATE_ALL, SELECTIVE",
    )


class FarmPlotCreate(FarmPlotBase):
    pass


class FarmPlotSizeManualUpdate(BaseModel):
    rai: int = Field(..., ge=0, le=1000)
    ngan: int = Field(..., ge=0, le=3)
    wah: int = Field(default=0, ge=0, le=99)
    lock_frame_on_manual_size: bool = Field(default=True)
    manual_size_note: Optional[str] = Field(default="")


class FarmPlotPrivacyUpdate(BaseModel):
    history_visibility: HistoryVisibilityMode


class FarmPlotResponse(FarmPlotBase):
    id: str


class ActivityLogCreate(BaseModel):
    plot_id: str = Field(..., min_length=2)
    date: str = Field(..., min_length=4)
    stage: str = Field(..., min_length=2)
    title: str = Field(..., min_length=2, max_length=255)
    note: Optional[str] = Field(default="")
    done: bool = Field(default=True)
    is_public: bool = Field(
        default=True,
        description="กำหนดให้คนอื่นดูบันทึกนี้ได้หรือไม่ (ใช้ร่วมกับโหมด SELECTIVE)",
    )
    photo_url: Optional[str] = Field(default="")


class ActivityLogVisibilityUpdate(BaseModel):
    is_public: bool


class ActivityLogResponse(ActivityLogCreate):
    id: str
    by: str
    likes: int = 0


class ActivityLogDeleteResponse(BaseModel):
    deleted: bool = True
    log_id: str
    plot_id: str
    message: str


IssueStatusType = Literal["รอดำเนินการ", "กำลังตรวจสอบ", "แก้ไขแล้ว"]


class IssueReportCreate(BaseModel):
    plot_id: str = Field(..., min_length=2, description="รหัสแปลงนาต้นทางที่แนบไปพร้อมรายงาน")
    plot_name: str = Field(..., min_length=2)
    plot_rai_info: Optional[str] = Field(default="")
    plot_coords: Optional[str] = Field(default="")
    photo_url: Optional[str] = Field(default="")
    target_audience: IssueTargetAudience = Field(
        default="GROUP_ORG",
        description="GROUP_ORG = แจ้งปัญหาการเพาะปลูกถึงกลุ่ม/องค์กร, SYSTEM_ADMIN = แจ้งปัญหาระบบ/เสนอแนะถึงแอดมิน",
    )
    issue_type: str = Field(..., min_length=2, max_length=150)
    severity: str = Field(default="ปานกลาง")
    detail: str = Field(..., min_length=2, max_length=1000)
    solution: Optional[str] = Field(default="")


class IssueStatusUpdate(BaseModel):
    status: IssueStatusType


class IssueReportResponse(IssueReportCreate):
    id: str
    owner_name: str
    date: str
    target_label: str
    status: str = "รอดำเนินการ"
    escalated_to_president: bool = False
    escalated_by: Optional[str] = None
    likes: int = 0


class ExecutiveDashboardResponse(BaseModel):
    total_members: int
    total_plots: int
    total_rai: int
    total_ngan: int
    total_wah: int
    area_formatted: str
    issues_pending: int
    issues_reviewing: int
    issues_resolved: int
    issues_escalated: int
    issues_total: int


PinCategoryType = Literal["MILL", "TRACTOR", "SUCTION", "OTHER"]
PinApprovalStatus = Literal["APPROVED", "PENDING", "REJECTED"]


class ServicePinCreate(BaseModel):
    category: PinCategoryType = Field(default="TRACTOR")
    name: str = Field(..., min_length=2, max_length=200)
    owner_name: str = Field(..., min_length=2, max_length=150)
    phone: str = Field(default="", max_length=40)
    price_rate: str = Field(..., min_length=2, max_length=120)
    description: str = Field(..., min_length=2, max_length=1000)
    lat: float = Field(..., ge=-90.0, le=90.0)
    lng: float = Field(..., ge=-180.0, le=180.0)
    photo_url: Optional[str] = Field(default="")


class ServicePinApprovalUpdate(BaseModel):
    approval_status: PinApprovalStatus


class ServicePinResponse(ServicePinCreate):
    id: str
    category_label: str
    approval_status: PinApprovalStatus
    created_by: str
    approved_by: Optional[str] = None
    created_at: str


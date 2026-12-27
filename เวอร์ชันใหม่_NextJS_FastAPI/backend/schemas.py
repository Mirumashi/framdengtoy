"""
ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
Domain Schemas & Data Contracts (Pydantic v2)
"""

from typing import List, Literal, Optional
from pydantic import BaseModel, Field, field_validator


RoleGroupType = Literal["ADMIN", "PRESIDENT", "VICE_PRESIDENT", "MEMBER", "FARMER"]
CanonicalVisibilityMode = Literal["PRIVATE", "GROUP_ONLY", "PUBLIC"]
HistoryVisibilityMode = Literal[
    "PRIVATE", "GROUP_ONLY", "PUBLIC", "PUBLIC_ALL", "PRIVATE_ALL", "SELECTIVE"
]
IssueTargetAudience = Literal["GROUP_ORG", "SYSTEM_ADMIN"]


def normalize_visibility_mode(raw: Optional[str]) -> CanonicalVisibilityMode:
    key = (raw or "").strip().upper()
    if key in ("PRIVATE", "PRIVATE_ALL"):
        return "PRIVATE"
    if key in ("GROUP_ONLY", "SELECTIVE"):
        return "GROUP_ONLY"
    return "PUBLIC"


class FarmPlotBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    member_id: str = Field(..., min_length=2, max_length=40)
    user_id: Optional[str] = Field(default="", max_length=40)
    owner_name: str = Field(..., min_length=2, max_length=150)
    owner_role: str = Field(default="สมาชิกกลุ่ม", max_length=100)
    rice_variety: str = Field(default="RD43", max_length=40)
    color: str = Field(default="#059669", pattern=r"^#[0-9a-fA-F]{6}$")
    stroke_color: Optional[str] = Field(default="", max_length=20)
    fill_opacity: float = Field(default=0.25, ge=0.0, le=1.0)
    start_date: Optional[str] = Field(default="", max_length=40)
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
    history_visibility: CanonicalVisibilityMode = Field(
        default="PUBLIC",
        description="การเปิดเผยบันทึกการทำนา 3 ระดับ: PRIVATE, GROUP_ONLY, PUBLIC",
    )
    shared_with: List[str] = Field(
        default_factory=list,
        description="รายชื่อรหัสสมาชิก/ผู้ใช้ที่อนุญาตให้เห็นเมื่อตั้งค่าเป็น GROUP_ONLY (เฉพาะคนที่เลือก)",
    )
    profile_photo: Optional[str] = Field(default="")

    @field_validator("history_visibility", mode="before")
    @classmethod
    def _normalize_history_visibility(cls, value: Optional[str]) -> CanonicalVisibilityMode:
        return normalize_visibility_mode(value)


class FarmPlotCreate(FarmPlotBase):
    pass


class FarmPlotUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    rice_variety: Optional[str] = Field(default=None, min_length=1, max_length=40)
    color: Optional[str] = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    stroke_color: Optional[str] = Field(default=None, max_length=20)
    fill_opacity: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    start_date: Optional[str] = Field(default=None, max_length=40)
    points: Optional[List[List[float]]] = Field(default=None, min_length=3)
    rai: Optional[int] = Field(default=None, ge=0, le=1000)
    ngan: Optional[int] = Field(default=None, ge=0, le=3)
    wah: Optional[int] = Field(default=None, ge=0, le=99)
    decimal_rai: Optional[float] = Field(default=None, ge=0.0)
    area_sqm: Optional[float] = Field(default=None, ge=0.0)
    lock_frame_on_manual_size: Optional[bool] = None
    manual_size_note: Optional[str] = Field(default=None, max_length=500)
    history_visibility: Optional[CanonicalVisibilityMode] = None
    shared_with: Optional[List[str]] = None
    archived: Optional[bool] = None

    @field_validator("history_visibility", mode="before")
    @classmethod
    def _normalize_optional_visibility(
        cls, value: Optional[str]
    ) -> Optional[CanonicalVisibilityMode]:
        if value is None:
            return None
        return normalize_visibility_mode(value)


class FarmPlotArchiveUpdate(BaseModel):
    archived: bool


class PlotEditHistoryEntry(BaseModel):
    history_id: str
    plot_id: str
    snapshot: dict
    edited_by: str
    edited_by_role: str = ""
    change_summary: str = ""
    created_at: str


class FarmPlotSizeManualUpdate(BaseModel):
    rai: int = Field(..., ge=0, le=1000)
    ngan: int = Field(..., ge=0, le=3)
    wah: int = Field(default=0, ge=0, le=99)
    lock_frame_on_manual_size: bool = Field(default=True)
    manual_size_note: Optional[str] = Field(default="", max_length=500)


class FarmPlotPrivacyUpdate(BaseModel):
    history_visibility: CanonicalVisibilityMode
    shared_with: Optional[List[str]] = None

    @field_validator("history_visibility", mode="before")
    @classmethod
    def _normalize_privacy_update(cls, value: Optional[str]) -> CanonicalVisibilityMode:
        return normalize_visibility_mode(value)


PlotLiveStatusType = Literal["IDLE", "WORKING", "CONSULTING", "MEETING", "BUSY"]


class PlotLiveStatusUpdate(BaseModel):
    live_status: PlotLiveStatusType = "IDLE"
    live_status_note: Optional[str] = Field(default="", max_length=250)
    live_steps: Optional[List[dict]] = None


class FarmPlotResponse(FarmPlotBase):
    id: str
    archived: bool = False
    live_status: PlotLiveStatusType = "IDLE"
    live_status_note: str = ""
    live_status_updated_at: Optional[str] = None
    live_steps: List[dict] = Field(default_factory=list)


class ActivityLogCreate(BaseModel):
    plot_id: str = Field(..., min_length=2)
    date: str = Field(..., min_length=4)
    stage: str = Field(..., min_length=2)
    title: str = Field(..., min_length=2, max_length=255)
    note: Optional[str] = Field(default="")
    done: bool = Field(default=True)
    is_public: bool = Field(
        default=True,
        description="กำหนดให้เปิดเผยบันทึกรายชิ้นหรือไม่ (ใช้ร่วมกับสิทธิ์การเข้าถึง 3 ระดับ)",
    )
    photo_url: Optional[str] = Field(default="")


class ActivityLogUpdate(BaseModel):
    done: Optional[bool] = None
    title: Optional[str] = Field(default=None, min_length=2, max_length=255)
    note: Optional[str] = None
    stage: Optional[str] = Field(default=None, min_length=2)
    date: Optional[str] = Field(default=None, min_length=4)
    is_public: Optional[bool] = None
    photo_url: Optional[str] = None


class ActivityLogVisibilityUpdate(BaseModel):
    is_public: bool


class ActivityLogResponse(ActivityLogCreate):
    id: str
    by: str
    likes: int = 0
    liked_by: List[str] = Field(default_factory=list)
    replies: List[dict] = Field(default_factory=list)


class ActivityLogDeleteResponse(BaseModel):
    deleted: bool = True
    log_id: str
    plot_id: str
    message: str


EscalationMode = Literal["AUTO", "MANUAL", "NONE"]
IssueWorkflowStage = Literal[
    "SUBMITTED",
    "MEMBER_REVIEWED",
    "ESCALATED_TO_EXECUTIVES",
    "IN_PROGRESS",
    "RESOLVED",
]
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
    escalation_mode: EscalationMode = Field(
        default="MANUAL",
        description="โหมดการส่งต่อ: AUTO = ส่งต่ออัตโนมัติหลังสมาชิกตรวจ, MANUAL = รอยืนยันส่งต่อเอง",
    )


class IssueMemberReviewUpdate(BaseModel):
    escalation_mode: Optional[EscalationMode] = None
    note: Optional[str] = Field(default="", max_length=1000)


class IssueEscalateUpdate(BaseModel):
    forward_to_executives: bool = True
    escalation_mode: Optional[EscalationMode] = None


class IssueStatusUpdate(BaseModel):
    status: IssueStatusType
    solution: Optional[str] = Field(default=None, max_length=1000)
    workflow_stage: Optional[IssueWorkflowStage] = None


class IssueReportResponse(IssueReportCreate):
    id: str
    owner_name: str
    owner_member_id: str = ""
    date: str
    target_label: str
    status: str = "รอดำเนินการ"
    workflow_stage: IssueWorkflowStage = "SUBMITTED"
    escalation_mode: EscalationMode = "MANUAL"
    member_reviewed: bool = False
    member_reviewed_by: Optional[str] = None
    member_reviewed_at: Optional[str] = None
    member_review_note: str = ""
    escalated_to_president: bool = False
    escalated_by: Optional[str] = None
    escalated_at: Optional[str] = None
    manual_forward_confirmed: bool = False
    updated_by: Optional[str] = None
    updated_at: Optional[str] = None
    likes: int = 0
    liked_by: List[str] = Field(default_factory=list)
    replies: List[dict] = Field(default_factory=list)
    custom_steps: List[dict] = Field(default_factory=list)


class IssueCustomStepCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    reason: Optional[str] = Field(default="", max_length=500)
    after_stage: Optional[str] = Field(default="IN_PROGRESS", max_length=60)


class IssueCustomStepUpdate(BaseModel):
    status: Literal["PENDING", "IN_PROGRESS", "DONE"] = "DONE"


class IssueReplyCreate(BaseModel):
    author_name: Optional[str] = None
    author_role_label: Optional[str] = None
    message: str = Field(..., min_length=1, max_length=2000)
    kind: Literal["QUESTION", "ANSWER", "COMMENT"] = "COMMENT"
    photo_url: Optional[str] = Field(default="", max_length=2000000)
    pinned: bool = False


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


class ServicePinUpdate(BaseModel):
    category: Optional[str] = None
    category_label: Optional[str] = None
    name: Optional[str] = None
    owner_name: Optional[str] = None
    phone: Optional[str] = None
    price_rate: Optional[str] = None
    description: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    photo_url: Optional[str] = None
    approval_status: Optional[PinApprovalStatus] = None
    approved_by: Optional[str] = None
    approved_at: Optional[str] = None


class ServicePinApprovalUpdate(BaseModel):
    approval_status: PinApprovalStatus


class ServicePinResponse(ServicePinCreate):
    id: str
    category_label: str
    approval_status: PinApprovalStatus
    created_by: str
    created_by_member_id: str = ""
    approved_by: Optional[str] = None
    approved_at: Optional[str] = None
    created_at: str


class RiceVarietyResponse(BaseModel):
    code: str
    name_th: str
    description: str = ""
    harvest_days: Optional[int] = None
    is_default: bool = False
    created_by: str
    created_at: str


RiceVarietyRequestStatus = Literal[
    "PENDING_APPROVAL",
    "READY_FOR_ADMIN",
    "PUBLISHED",
    "REJECTED",
]
RiceVarietyApprovalDecision = Literal["APPROVE", "REJECT"]


class RiceVarietyRequestCreate(BaseModel):
    code: str = Field(..., min_length=2, max_length=30)
    name_th: str = Field(..., min_length=2, max_length=150)
    description: Optional[str] = Field(default="", max_length=1000)
    harvest_days: Optional[int] = Field(default=None, ge=60, le=240)


class RiceVarietyApprovalUpdate(BaseModel):
    decision: RiceVarietyApprovalDecision = "APPROVE"
    reason: Optional[str] = Field(default="", max_length=500)


class RiceVarietyRequestResponse(BaseModel):
    id: str
    code: str
    name_th: str
    description: str = ""
    harvest_days: Optional[int] = None
    requested_by: str
    requested_by_member_id: str = ""
    requested_by_role: str
    requested_at: str
    president_approved: bool = False
    president_approved_by: Optional[str] = None
    president_approved_at: Optional[str] = None
    vice_president_approved: bool = False
    vice_president_approved_by: Optional[str] = None
    vice_president_approved_at: Optional[str] = None
    admin_published: bool = False
    published_by: Optional[str] = None
    published_at: Optional[str] = None
    status: RiceVarietyRequestStatus = "PENDING_APPROVAL"
    rejection_reason: Optional[str] = None


class GoogleMapsResolveRequest(BaseModel):
    url: str = Field(..., min_length=3, max_length=2000)


class GoogleMapsResolveResponse(BaseModel):
    ok: bool
    lat: Optional[float] = None
    lng: Optional[float] = None
    resolved_url: str = ""
    google_maps_url: str = ""
    message: str = ""


class ActivityLogShareRequestCreate(BaseModel):
    recipient_identifier: str = Field(..., min_length=3, max_length=255)
    share_mode: Literal["VIEW_ONLY", "COPY_TO_USE"] = "VIEW_ONLY"


class ActivityLogShareDecision(BaseModel):
    decision: Literal["ACCEPTED", "REJECTED"]
    target_plot_id: Optional[str] = None


class UserAccountResponse(BaseModel):
    user_id: str
    member_id: str
    name: str
    email: str = ""
    phone: str = ""
    phone_verified: bool = False
    role: str
    role_label: str = ""
    avatar_url: str = ""
    pending_name: str = ""
    pending_avatar_url: str = ""
    profile_approval_status: Literal["APPROVED", "PENDING", "REJECTED"] = "APPROVED"
    profile_approved_by: str = ""
    account_status: Literal["PENDING_APPROVAL", "APPROVED", "REJECTED"] = "APPROVED"
    account_approved_by: str = ""
    account_approved_at: str = ""
    account_rejection_reason: str = ""
    is_suspended: bool = False
    auth_provider: str = "STANDARD"
    created_at: str
    updated_at: str


class AuthRegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    phone: str = Field(..., min_length=9, max_length=30)
    email: Optional[str] = Field(default="", max_length=150)
    password: str = Field(..., min_length=6, max_length=128)
    role: Literal["FARMER", "MEMBER"] = "FARMER"
    auth_provider: Literal["STANDARD", "EMAIL"] = "STANDARD"


class AuthLoginRequest(BaseModel):
    identifier: str = Field(..., min_length=2, max_length=150)
    password: str = Field(..., min_length=1, max_length=128)


class ForgotPasswordOtpRequest(BaseModel):
    identifier: str = Field(..., min_length=3, max_length=150)


class ForgotPasswordResetRequest(BaseModel):
    identifier: str = Field(..., min_length=3, max_length=150)
    otp_code: str = Field(..., min_length=4, max_length=10)
    new_password: str = Field(..., min_length=6, max_length=128)


class ProfileUpdateRequest(BaseModel):
    pending_name: Optional[str] = Field(default=None, max_length=150)
    pending_avatar_url: Optional[str] = Field(default=None, max_length=2_000_000)


class ProfileApprovalRequest(BaseModel):
    decision: Literal["APPROVED", "REJECTED"]


class EmailOtpRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=150)


class EmailOtpConfirmRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=150)
    otp_code: str = Field(..., min_length=4, max_length=12)


class AdminUserRoleUpdateRequest(BaseModel):
    role: Literal["FARMER", "MEMBER", "VICE_PRESIDENT", "PRESIDENT", "ADMIN"]
    role_label: Optional[str] = Field(default=None, max_length=150)


class AdminAccountApprovalRequest(BaseModel):
    decision: Literal["APPROVED", "REJECTED"]
    reason: Optional[str] = Field(default="", max_length=500)


class AdminUserSuspendRequest(BaseModel):
    suspended: bool
    reason: Optional[str] = Field(default="", max_length=300)


class AdminCreateUserRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    member_id: Optional[str] = Field(default=None, max_length=40)
    phone: str = Field(default="", max_length=30)
    email: str = Field(default="", max_length=150)
    password: str = Field(..., min_length=6, max_length=128)
    role: Literal["FARMER", "MEMBER", "VICE_PRESIDENT", "PRESIDENT", "ADMIN"] = "FARMER"


class AdminUpdateUserRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    member_id: Optional[str] = Field(default=None, min_length=2, max_length=40)
    phone: Optional[str] = Field(default=None, max_length=30)
    email: Optional[str] = Field(default=None, max_length=150)
    role: Optional[Literal["FARMER", "MEMBER", "VICE_PRESIDENT", "PRESIDENT", "ADMIN"]] = None
    password: Optional[str] = Field(default=None, min_length=6, max_length=128)
    account_status: Optional[Literal["PENDING_APPROVAL", "APPROVED", "REJECTED"]] = None


class RiceMarketItem(BaseModel):
    key: str = Field(..., min_length=1, max_length=32)
    name: str = Field(..., min_length=1, max_length=120)
    days: int = Field(default=110, ge=60, le=240)
    priceToday: int = Field(..., ge=1000, le=100000)
    priceTomorrow: int = Field(..., ge=1000, le=100000)
    priceMin: int = Field(..., ge=1000, le=100000)
    priceMax: int = Field(..., ge=1000, le=100000)
    moistureStd: str = Field(default="ความชื้นไม่เกิน 15%", max_length=120)
    marketNote: str = Field(default="", max_length=500)


class RiceMarketUpdateRequest(BaseModel):
    items: List[RiceMarketItem]
    mode: Literal["AUTO", "MANUAL"] = "MANUAL"


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=6, max_length=128)


class ContactUpdateRequest(BaseModel):
    phone: Optional[str] = Field(default=None, max_length=30)
    email: Optional[str] = Field(default=None, max_length=150)


class GoogleAuthRequest(BaseModel):
    supabase_access_token: Optional[str] = Field(default=None, max_length=8000)
    id_token: Optional[str] = Field(default=None, max_length=4000)
    email: Optional[str] = Field(default=None, max_length=150)
    name: Optional[str] = Field(default=None, max_length=150)
    avatar_url: Optional[str] = Field(default="", max_length=2000)


class NoteFolderCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    description: Optional[str] = Field(default="", max_length=400)
    visibility_mode: Literal["PRIVATE", "GROUP_ONLY", "PUBLIC"] = "PRIVATE"
    shared_with: List[str] = Field(default_factory=list)
    color: Optional[str] = Field(default="#1b5e20", max_length=20)


class NoteFolderUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    description: Optional[str] = Field(default=None, max_length=400)
    visibility_mode: Optional[Literal["PRIVATE", "GROUP_ONLY", "PUBLIC"]] = None
    shared_with: Optional[List[str]] = None
    color: Optional[str] = Field(default=None, max_length=20)


class NoteFolderResponse(BaseModel):
    id: str
    name: str
    description: str
    owner_member_id: str
    owner_name: str
    visibility_mode: Literal["PRIVATE", "GROUP_ONLY", "PUBLIC"]
    shared_with: List[str] = Field(default_factory=list)
    color: str
    created_at: str
    updated_at: str


class QuickNoteCreate(BaseModel):
    folder_id: Optional[str] = Field(default="", max_length=60)
    title: str = Field(..., min_length=1, max_length=200)
    note: Optional[str] = Field(default="", max_length=2000)
    stage: Optional[str] = Field(default="บันทึกทั่วไป", max_length=80)
    date: Optional[str] = Field(default=None, max_length=20)
    visibility_mode: Literal["PRIVATE", "GROUP_ONLY", "PUBLIC"] = "PRIVATE"
    shared_with: List[str] = Field(default_factory=list)
    is_done: Optional[bool] = False


class QuickNoteUpdate(BaseModel):
    folder_id: Optional[str] = Field(default=None, max_length=60)
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    note: Optional[str] = Field(default=None, max_length=2000)
    stage: Optional[str] = Field(default=None, max_length=80)
    date: Optional[str] = Field(default=None, max_length=20)
    visibility_mode: Optional[Literal["PRIVATE", "GROUP_ONLY", "PUBLIC"]] = None
    shared_with: Optional[List[str]] = None
    is_done: Optional[bool] = None


class QuickNoteResponse(BaseModel):
    id: str
    folder_id: str
    title: str
    note: str
    stage: str
    date: str
    visibility_mode: Literal["PRIVATE", "GROUP_ONLY", "PUBLIC"]
    shared_with: List[str] = Field(default_factory=list)
    is_done: bool
    owner_member_id: str
    owner_name: str
    created_at: str
    updated_at: str


class FolderShareLinkCreate(BaseModel):
    source_type: Literal["PLOT", "CUSTOM_FOLDER"]
    source_id: str = Field(..., min_length=2, max_length=80)
    share_mode: Literal["VIEW_ONLY", "COPY_TO_USE"] = "VIEW_ONLY"


class FolderShareLinkCopyRequest(BaseModel):
    target_plot_id: Optional[str] = Field(default=None, max_length=80)
    new_folder_name: Optional[str] = Field(default=None, max_length=120)


class EmailAlertRequest(BaseModel):
    to_email: Optional[str] = Field(default=None, max_length=150)
    subject: str = Field(..., min_length=1, max_length=200)
    body: str = Field(..., min_length=1, max_length=4000)


class PlotSizeRequestCreate(BaseModel):
    points: Optional[List[List[float]]] = None
    rai: int = Field(..., ge=0, le=5000)
    ngan: int = Field(..., ge=0, le=3)
    wah: int = Field(..., ge=0, le=99)
    lock_frame_on_manual_size: bool = False
    manual_size_note: Optional[str] = Field(default="", max_length=300)


class PlotSizeRequestDecision(BaseModel):
    decision: Literal["APPROVE", "REJECT"]
    reason: Optional[str] = Field(default="", max_length=400)


class PlotSizeRequestResponse(BaseModel):
    id: str
    plot_id: str
    plot_name: str
    requested_by: str
    requested_by_member_id: str
    points: List[List[float]]
    rai: int
    ngan: int
    wah: int
    decimal_rai: float
    area_sqm: float
    lock_frame_on_manual_size: bool
    manual_size_note: str
    status: Literal["PENDING", "APPROVED", "REJECTED"]
    reviewed_by: Optional[str] = None
    reviewed_at: Optional[str] = None
    rejection_reason: str = ""
    created_at: str


class LogSubNoteCreate(BaseModel):
    content: str = Field(..., min_length=1, max_length=1000)
    visibility_mode: Literal["PRIVATE", "GROUP_ONLY", "PUBLIC"] = "GROUP_ONLY"
    photo_url: Optional[str] = Field(default="", max_length=2000000)


class LogSubNoteUpdate(BaseModel):
    content: Optional[str] = Field(default=None, min_length=1, max_length=1000)
    visibility_mode: Optional[Literal["PRIVATE", "GROUP_ONLY", "PUBLIC"]] = None
    log_id: Optional[str] = Field(default=None, min_length=2, max_length=80)
    photo_url: Optional[str] = Field(default=None, max_length=2000000)


class LogSubNoteResponse(BaseModel):
    id: str
    log_id: str
    author_id: str
    author_name: str
    content: str
    visibility_mode: Literal["PRIVATE", "GROUP_ONLY", "PUBLIC"]
    photo_url: str = ""
    created_at: str


class ScheduledAlertCreate(BaseModel):
    mode: Literal["ONCE", "WINDOW"] = "ONCE"
    time: str = Field(default="08:00", max_length=10)
    window_start: str = Field(default="08:00", max_length=10)
    window_end: str = Field(default="17:00", max_length=10)
    interval_mins: int = Field(default=30, ge=5, le=720)
    subject: str = Field(..., min_length=1, max_length=200)
    body: Optional[str] = Field(default="", max_length=2000)
    with_email: bool = False
    email_to: Optional[str] = Field(default="", max_length=150)
    webhook_url: Optional[str] = Field(default="", max_length=500)
    date_mode: Literal["EVERY_DAY", "SINGLE_DATE", "DATE_RANGE"] = "EVERY_DAY"
    date: Optional[str] = Field(default=None, max_length=20)
    date_start: Optional[str] = Field(default=None, max_length=20)
    date_end: Optional[str] = Field(default=None, max_length=20)
    enabled: bool = True
    source_kind: Literal["CUSTOM", "NOTE", "LOG"] = "CUSTOM"
    source_id: Optional[str] = Field(default="", max_length=80)


class ScheduledAlertUpdate(BaseModel):
    enabled: Optional[bool] = None
    last_fired_slot: Optional[str] = Field(default=None, max_length=40)
    webhook_url: Optional[str] = Field(default=None, max_length=500)
    email_to: Optional[str] = Field(default=None, max_length=150)
    with_email: Optional[bool] = None


class ScheduledAlertResponse(BaseModel):
    id: str
    owner_member_id: str
    owner_name: str
    mode: Literal["ONCE", "WINDOW"]
    time: str
    window_start: str
    window_end: str
    interval_mins: int
    subject: str
    body: str
    with_email: bool
    email_to: str = ""
    webhook_url: str = ""
    date_mode: Literal["EVERY_DAY", "SINGLE_DATE", "DATE_RANGE"]
    date: Optional[str] = None
    date_start: Optional[str] = None
    date_end: Optional[str] = None
    enabled: bool
    last_fired_slot: Optional[str] = None
    source_kind: Literal["CUSTOM", "NOTE", "LOG"] = "CUSTOM"
    source_id: str = ""
    created_at: str


class WebhookAlertDispatchRequest(BaseModel):
    webhook_url: Optional[str] = Field(default="", max_length=500)
    subject: str = Field(..., min_length=1, max_length=200)
    body: Optional[str] = Field(default="", max_length=2000)

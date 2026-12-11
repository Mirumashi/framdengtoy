-- =============================================================================
-- ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
-- Supabase PostgreSQL Schema + Storage Bucket (Idempotent)
-- วิธีใช้: คัดลอกไฟล์นี้ทั้งหมดไปวางใน Supabase Dashboard -> SQL Editor -> กด Run
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.plots (
    id TEXT PRIMARY KEY,
    member_id TEXT NOT NULL,
    user_id TEXT NOT NULL DEFAULT '',
    owner_name TEXT NOT NULL,
    owner_role TEXT NOT NULL DEFAULT 'สมาชิกกลุ่ม',
    name TEXT NOT NULL,
    rice_variety TEXT NOT NULL DEFAULT 'RD43',
    color TEXT NOT NULL DEFAULT '#059669',
    stroke_color TEXT NOT NULL DEFAULT '',
    fill_opacity DOUBLE PRECISION NOT NULL DEFAULT 0.25,
    start_date TEXT NOT NULL DEFAULT '',
    rai INTEGER NOT NULL DEFAULT 0,
    ngan INTEGER NOT NULL DEFAULT 0,
    wah INTEGER NOT NULL DEFAULT 0,
    decimal_rai DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    area_sqm DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    points_json TEXT NOT NULL,
    lock_frame_on_manual_size INTEGER NOT NULL DEFAULT 0,
    manual_size_note TEXT NOT NULL DEFAULT '',
    history_visibility TEXT NOT NULL DEFAULT 'PUBLIC',
    profile_photo TEXT NOT NULL DEFAULT '',
    archived INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.activity_logs (
    id TEXT PRIMARY KEY,
    plot_id TEXT NOT NULL REFERENCES public.plots(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    stage TEXT NOT NULL,
    title TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    done INTEGER NOT NULL DEFAULT 1,
    is_public INTEGER NOT NULL DEFAULT 1,
    photo_url TEXT NOT NULL DEFAULT '',
    "by" TEXT NOT NULL,
    likes INTEGER NOT NULL DEFAULT 0,
    liked_by_json TEXT NOT NULL DEFAULT '[]',
    replies_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS public.issue_reports (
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

CREATE TABLE IF NOT EXISTS public.service_pins (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    category_label TEXT NOT NULL,
    name TEXT NOT NULL,
    owner_name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    price_rate TEXT NOT NULL,
    description TEXT NOT NULL,
    lat DOUBLE PRECISION NOT NULL,
    lng DOUBLE PRECISION NOT NULL,
    photo_url TEXT NOT NULL DEFAULT '',
    approval_status TEXT NOT NULL DEFAULT 'PENDING',
    created_by TEXT NOT NULL,
    created_by_member_id TEXT NOT NULL DEFAULT '',
    approved_by TEXT DEFAULT NULL,
    approved_at TEXT DEFAULT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.rice_varieties (
    code TEXT PRIMARY KEY,
    name_th TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    harvest_days INTEGER DEFAULT NULL,
    is_default INTEGER NOT NULL DEFAULT 0,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.rice_variety_requests (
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

CREATE TABLE IF NOT EXISTS public.user_accounts (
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
    account_status TEXT NOT NULL DEFAULT 'APPROVED',
    account_approved_by TEXT NOT NULL DEFAULT '',
    account_approved_at TEXT NOT NULL DEFAULT '',
    account_rejection_reason TEXT NOT NULL DEFAULT '',
    is_suspended INTEGER NOT NULL DEFAULT 0,
    otp_code TEXT NOT NULL DEFAULT '',
    otp_purpose TEXT NOT NULL DEFAULT '',
    auth_provider TEXT NOT NULL DEFAULT 'STANDARD',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.plot_edit_history (
    history_id TEXT PRIMARY KEY,
    plot_id TEXT NOT NULL,
    snapshot_json TEXT NOT NULL,
    edited_by TEXT NOT NULL,
    edited_by_role TEXT NOT NULL DEFAULT '',
    change_summary TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.activity_log_share_requests (
    id TEXT PRIMARY KEY,
    log_id TEXT NOT NULL REFERENCES public.activity_logs(id) ON DELETE CASCADE,
    sender_member_id TEXT NOT NULL,
    sender_name TEXT NOT NULL,
    recipient_member_id TEXT NOT NULL,
    recipient_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PENDING',
    created_at TEXT NOT NULL,
    responded_at TEXT DEFAULT NULL,
    UNIQUE(log_id, recipient_member_id)
);

CREATE TABLE IF NOT EXISTS public.system_audit_logs (
    id TEXT PRIMARY KEY,
    actor_name TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL DEFAULT '',
    detail TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.rice_market_state (
    id TEXT PRIMARY KEY,
    mode TEXT NOT NULL DEFAULT 'AUTO',
    source_label TEXT NOT NULL DEFAULT '',
    updated_by TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL,
    items_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.note_folders (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    owner_member_id TEXT NOT NULL,
    owner_name TEXT NOT NULL,
    visibility_mode TEXT NOT NULL DEFAULT 'PRIVATE',
    color TEXT NOT NULL DEFAULT '#1b5e20',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.quick_notes (
    id TEXT PRIMARY KEY,
    folder_id TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    stage TEXT NOT NULL DEFAULT 'บันทึกทั่วไป',
    date TEXT NOT NULL,
    visibility_mode TEXT NOT NULL DEFAULT 'PRIVATE',
    is_done INTEGER NOT NULL DEFAULT 0,
    owner_member_id TEXT NOT NULL,
    owner_name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.plot_size_requests (
    id TEXT PRIMARY KEY,
    plot_id TEXT NOT NULL REFERENCES public.plots(id) ON DELETE CASCADE,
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
);

CREATE TABLE IF NOT EXISTS public.log_subnotes (
    id TEXT PRIMARY KEY,
    log_id TEXT NOT NULL,
    author_id TEXT NOT NULL,
    author_name TEXT NOT NULL,
    content TEXT NOT NULL,
    visibility_mode TEXT NOT NULL DEFAULT 'GROUP_ONLY',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.scheduled_alerts (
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
);

-- Idempotent column upgrades for existing Supabase deployments
ALTER TABLE public.plots ADD COLUMN IF NOT EXISTS archived INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.plots ADD COLUMN IF NOT EXISTS live_status TEXT NOT NULL DEFAULT 'IDLE';
ALTER TABLE public.plots ADD COLUMN IF NOT EXISTS live_status_note TEXT NOT NULL DEFAULT '';
ALTER TABLE public.plots ADD COLUMN IF NOT EXISTS live_status_updated_at TEXT DEFAULT NULL;
ALTER TABLE public.plots ADD COLUMN IF NOT EXISTS live_steps_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE public.issue_reports ADD COLUMN IF NOT EXISTS custom_steps_json TEXT NOT NULL DEFAULT '[]';

-- Indexes
CREATE INDEX IF NOT EXISTS idx_plots_member_id ON public.plots(member_id);
CREATE INDEX IF NOT EXISTS idx_logs_plot_id ON public.activity_logs(plot_id);
CREATE INDEX IF NOT EXISTS idx_issues_audience ON public.issue_reports(target_audience);
CREATE INDEX IF NOT EXISTS idx_pins_status ON public.service_pins(approval_status);
CREATE INDEX IF NOT EXISTS idx_rvr_status ON public.rice_variety_requests(status);
CREATE INDEX IF NOT EXISTS idx_plot_edit_history_plot_id ON public.plot_edit_history(plot_id);
CREATE INDEX IF NOT EXISTS idx_share_requests_recipient ON public.activity_log_share_requests(recipient_member_id, status);
CREATE INDEX IF NOT EXISTS idx_user_accounts_email ON public.user_accounts(email);
CREATE INDEX IF NOT EXISTS idx_user_accounts_phone ON public.user_accounts(phone);
CREATE INDEX IF NOT EXISTS idx_quick_notes_folder_id ON public.quick_notes(folder_id);
CREATE INDEX IF NOT EXISTS idx_log_subnotes_log_id ON public.log_subnotes(log_id);
CREATE INDEX IF NOT EXISTS idx_scheduled_alerts_owner ON public.scheduled_alerts(owner_member_id);

-- เปิด Row Level Security (RLS) เพื่อป้องกันการดึงข้อมูลตรงจากฝั่งเบราว์เซอร์โดยไม่ผ่าน FastAPI RBAC
-- (FastAPI ใช้ SUPABASE_SERVICE_ROLE_KEY ซึ่งข้าม RLS ได้อย่างปลอดภัย)
ALTER TABLE public.plots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.issue_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_pins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rice_varieties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rice_variety_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plot_edit_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_log_share_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rice_market_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.note_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quick_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plot_size_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.log_subnotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scheduled_alerts ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- Supabase Storage Bucket สำหรับเก็บรูปภาพแปลงนา บันทึกทำนา หมุดบริการ และโปรไฟล์
-- =============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'thunglom-media',
    'thunglom-media',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'storage'
          AND tablename = 'objects'
          AND policyname = 'Public read access for thunglom-media'
    ) THEN
        CREATE POLICY "Public read access for thunglom-media"
            ON storage.objects FOR SELECT
            USING (bucket_id = 'thunglom-media');
    END IF;
END $$;

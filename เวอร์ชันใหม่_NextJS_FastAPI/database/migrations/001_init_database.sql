-- =============================================================================
-- โครงสร้างฐานข้อมูล PostgreSQL & PostGIS
-- โครงการ: ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
-- รองรับ:
--   1. โครงสร้างบุคลากร 28 คน (แอดมิน 1, ประธาน: นายอานุก, รองประธาน: นายวัชรา เดชอุปการ, สมาชิก 5, เกษตรกร 20)
--   2. ระบบตรวจสอบจำนวนพื้นที่เพาะปลูกและประวัติการเพาะปลูกของสมาชิกแต่ละราย
--   3. ระบบบันทึกกิจกรรมการทำนาตามระยะการเพาะปลูก (เพื่อป้องกันการหลงลืม) ภายใต้สิทธิ์การแชร์ 3 ระดับ
--   4. ระบบแจ้งปัญหาแปลงนาแบบ 5 ขั้นตอน พร้อมตัวเลือกส่งต่อแบบ Auto และ Manual ถึงประธานและรองประธาน
--   5. แนวโน้มราคาข้าว (วันนี้ และ วันพรุ่งนี้) สถานะสภาพอากาศ และปักหมุดบริการชุมชนพร้อมการตรวจรับรอง
--   6. ระบบคำขอเพิ่มประเภทข้าวใหม่แบบอนุมัติคู่ (ประธานและรองประธาน) ก่อนให้แอดมินเพิ่มเข้าสู่ระบบ
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. ตารางโครงสร้างบุคลากรและสมาชิก (28 คน)
CREATE TABLE group_members (
    member_id VARCHAR(20) PRIMARY KEY,
    member_code VARCHAR(30) UNIQUE NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    role_group VARCHAR(30) NOT NULL CHECK (role_group IN ('ADMIN', 'PRESIDENT', 'VICE_PRESIDENT', 'MEMBER', 'FARMER')),
    role_title VARCHAR(100) NOT NULL,
    phone_number VARCHAR(20),
    plot_name VARCHAR(150),
    area_rai INT DEFAULT 0,
    area_ngan INT DEFAULT 0,
    decimal_rai DECIMAL(8, 2) DEFAULT 0.00,
    rice_variety_code VARCHAR(30),
    history_summary TEXT,
    issue_status VARCHAR(50) DEFAULT 'ปกติ',
    issue_detail TEXT,
    membership_status VARCHAR(30) DEFAULT 'ACTIVE',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. ตารางสายพันธุ์ข้าวมาตรฐานของระบบ (รองรับการเพิ่มพันธุ์ข้าวใหม่ที่ผ่านการอนุมัติคู่)
CREATE TABLE rice_varieties (
    code VARCHAR(30) PRIMARY KEY,
    name_th VARCHAR(150) UNIQUE NOT NULL,
    description TEXT DEFAULT '',
    harvest_days INT,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_by VARCHAR(150) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO rice_varieties (code, name_th, description, harvest_days, is_default, created_by) VALUES
('RD43', 'ข้าว กข43', 'ข้าวเจ้าไม่ไวต่อช่วงแสง ดัชนีน้ำตาลปานกลางค่อนข้างต่ำ อายุเก็บเกี่ยวสั้น', 100, TRUE, 'ระบบมาตรฐานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9'),
('KDML105', 'ข้าวขาวดอกมะลิ 105', 'ข้าวหอมมะลิคุณภาพสูง เมล็ดเรียวยาว หอมนุ่ม เป็นพันธุ์หลักของกลุ่ม', 120, TRUE, 'ระบบมาตรฐานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9'),
('RD6', 'ข้าวเหนียว กข6', 'ข้าวเหนียวไวต่อช่วงแสง กลิ่นหอม นุ่ม เหมาะสำหรับพื้นที่เพาะปลูกภาคเหนือ', 130, TRUE, 'ระบบมาตรฐานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9'),
('RD79', 'ข้าว กข79', 'ข้าวเจ้าพื้นนุ่มไม่ไวต่อช่วงแสง ผลผลิตสูง ต้านทานโรคไหม้และเพลี้ยกระโดดสีน้ำตาล', 115, TRUE, 'ระบบมาตรฐานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9'),
('RICEBERRY', 'ข้าวไรซ์เบอร์รี่', 'ข้าวเจ้าสีม่วงเข้มอุดมสารต้านอนุมูลอิสระ เหมาะสำหรับการผลิตเกษตรอินทรีย์ PGS', 125, TRUE, 'ระบบมาตรฐานกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9')
ON CONFLICT (code) DO NOTHING;

-- 3. ตารางคำขอเพิ่มประเภทข้าวใหม่ (สมาชิกเสนอ -> ประธานและรองประธานอนุมัติคู่ -> แอดมินเพิ่ม)
CREATE TABLE rice_variety_requests (
    request_id VARCHAR(40) PRIMARY KEY,
    code VARCHAR(30) NOT NULL,
    name_th VARCHAR(150) NOT NULL,
    description TEXT DEFAULT '',
    harvest_days INT,
    requested_by VARCHAR(150) NOT NULL,
    requested_by_member_id VARCHAR(40) DEFAULT '',
    requested_by_role VARCHAR(30) NOT NULL,
    requested_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    president_approved BOOLEAN NOT NULL DEFAULT FALSE,
    president_approved_by VARCHAR(150),
    president_approved_at TIMESTAMP WITH TIME ZONE,
    vice_president_approved BOOLEAN NOT NULL DEFAULT FALSE,
    vice_president_approved_by VARCHAR(150),
    vice_president_approved_at TIMESTAMP WITH TIME ZONE,
    admin_published BOOLEAN NOT NULL DEFAULT FALSE,
    published_by VARCHAR(150),
    published_at TIMESTAMP WITH TIME ZONE,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING_APPROVAL' CHECK (status IN ('PENDING_APPROVAL', 'READY_FOR_ADMIN', 'PUBLISHED', 'REJECTED')),
    rejection_reason TEXT
);

-- 4. ตารางแปลงนาและพิกัดดาวเทียม (GIS Plots - รองรับหลายแปลงต่อสมาชิก 1 คน และระบบล็อกกรอบหมุด)
CREATE TABLE farm_plots (
    plot_id VARCHAR(30) PRIMARY KEY,
    member_id VARCHAR(20) REFERENCES group_members(member_id) ON DELETE CASCADE,
    plot_name VARCHAR(150) NOT NULL,
    rice_variety_code VARCHAR(30) NOT NULL,
    planting_date DATE NOT NULL,
    plot_color VARCHAR(20) DEFAULT '#059669',
    stroke_color VARCHAR(20) DEFAULT '',
    fill_opacity DECIMAL(4, 2) DEFAULT 0.25,
    area_rai INT NOT NULL,
    area_ngan INT DEFAULT 0,
    area_wa INT DEFAULT 0,
    decimal_rai DECIMAL(8, 2) NOT NULL,
    area_sqm DECIMAL(12, 2) DEFAULT 0.00,
    lock_frame_on_manual_size BOOLEAN DEFAULT FALSE,
    manual_size_note TEXT,
    history_visibility VARCHAR(30) DEFAULT 'PUBLIC' CHECK (history_visibility IN ('PRIVATE', 'GROUP_ONLY', 'PUBLIC', 'PUBLIC_ALL', 'PRIVATE_ALL', 'SELECTIVE')),
    issue_status VARCHAR(50) DEFAULT 'ปกติ',
    boundary_geom GEOMETRY(Polygon, 4326),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. ตารางบันทึกการทำนาตามระยะการเพาะปลูก (รองรับการเปิด/ปิดการมองเห็นรายบันทึก is_public)
CREATE TABLE farming_activity_logs (
    log_id VARCHAR(40) PRIMARY KEY,
    plot_id VARCHAR(30) REFERENCES farm_plots(plot_id) ON DELETE CASCADE,
    activity_date VARCHAR(50) NOT NULL,
    farming_stage VARCHAR(100) NOT NULL,
    activity_title VARCHAR(255) NOT NULL,
    activity_note TEXT,
    is_completed BOOLEAN DEFAULT TRUE,
    is_public BOOLEAN DEFAULT TRUE,
    photo_url TEXT,
    likes_count INT DEFAULT 0,
    liked_by_json TEXT DEFAULT '[]',
    recorded_by VARCHAR(150),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. ตารางแจ้งปัญหาแปลงนาถึงกลุ่มองค์กร และแจ้งปัญหาระบบ/เสนอแนะถึงแอดมิน (5 ขั้นตอน + Auto/Manual)
CREATE TABLE crop_issue_reports (
    issue_id VARCHAR(40) PRIMARY KEY,
    plot_id VARCHAR(30) REFERENCES farm_plots(plot_id) ON DELETE SET NULL,
    plot_name VARCHAR(150) NOT NULL,
    plot_rai_info VARCHAR(100),
    owner_name VARCHAR(150) NOT NULL,
    owner_member_id VARCHAR(40) DEFAULT '',
    rice_variety_name VARCHAR(100),
    report_date VARCHAR(50) NOT NULL,
    target_audience VARCHAR(30) DEFAULT 'GROUP_ORG' CHECK (target_audience IN ('GROUP_ORG', 'SYSTEM_ADMIN')),
    target_label VARCHAR(150) DEFAULT 'แจ้งกลุ่มผู้ผลิตเมล็ดพันธุ์ / คณะกรรมการตรวจแปลง',
    issue_type VARCHAR(100) NOT NULL,
    severity_level VARCHAR(50) DEFAULT 'ปานกลาง',
    symptom_detail TEXT NOT NULL,
    solution_detail TEXT NOT NULL,
    plot_coords VARCHAR(80), -- พิกัดแปลงนาต้นทาง (lat, lng)
    photo_url TEXT, -- ภาพหลักฐานประกอบการแจ้งปัญหาโรคพืชหรือขอรับต้นกล้า
    resolution_status VARCHAR(50) DEFAULT 'รอดำเนินการ' CHECK (resolution_status IN ('รอดำเนินการ', 'กำลังตรวจสอบ', 'กำลังติดตาม', 'แก้ไขแล้ว')),
    workflow_stage VARCHAR(40) NOT NULL DEFAULT 'SUBMITTED' CHECK (workflow_stage IN ('SUBMITTED', 'MEMBER_REVIEWED', 'ESCALATED_TO_EXECUTIVES', 'IN_PROGRESS', 'RESOLVED')),
    escalation_mode VARCHAR(10) NOT NULL DEFAULT 'MANUAL' CHECK (escalation_mode IN ('AUTO', 'MANUAL')),
    member_reviewed BOOLEAN NOT NULL DEFAULT FALSE,
    member_reviewed_by VARCHAR(150),
    member_reviewed_at TIMESTAMP WITH TIME ZONE,
    member_review_note TEXT DEFAULT '',
    escalated_to_president BOOLEAN DEFAULT FALSE, -- ส่งต่อเคสถึงประธานและรองประธานพิจารณา
    escalated_by VARCHAR(150),
    escalated_at TIMESTAMP WITH TIME ZONE,
    manual_forward_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    updated_by VARCHAR(150),
    updated_at TIMESTAMP WITH TIME ZONE,
    likes_count INT DEFAULT 0,
    liked_by_json TEXT DEFAULT '[]',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. ตารางกระดานแบ่งปันข้อมูลและเทคนิคในการทำนา
CREATE TABLE community_knowledge_posts (
    post_id VARCHAR(40) PRIMARY KEY,
    author_name VARCHAR(150) NOT NULL,
    author_role VARCHAR(100) NOT NULL,
    post_date VARCHAR(50) NOT NULL,
    topic_category VARCHAR(100) NOT NULL,
    post_title VARCHAR(255) NOT NULL,
    post_content TEXT NOT NULL,
    likes_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. ตารางปักหมุดโรงสีข้าวและบริการชุมชน (เริ่มต้นสถานะรอตรวจสอบจนกว่าผู้เกี่ยวข้องจะตรวจรับรอง)
CREATE TABLE community_map_pins (
    pin_id VARCHAR(40) PRIMARY KEY,
    pin_category VARCHAR(30) NOT NULL CHECK (pin_category IN ('MILL', 'TRACTOR', 'SUCTION', 'OTHER')),
    category_label VARCHAR(100) NOT NULL,
    pin_name VARCHAR(200) NOT NULL,
    owner_name VARCHAR(150) NOT NULL,
    phone_number VARCHAR(30),
    price_rate VARCHAR(150) NOT NULL, -- เช่น 11,500 บาท/ตัน หรือ 500 บาท/ชั่วโมง
    moisture_or_condition VARCHAR(200),
    detail_description TEXT NOT NULL, -- แสดงรายละเอียดและราคา/ชั่วโมงในส่วนอธิบาย
    image_data_url TEXT,
    latitude DECIMAL(10, 6) NOT NULL,
    longitude DECIMAL(10, 6) NOT NULL,
    approval_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED')),
    created_by VARCHAR(150) NOT NULL,
    created_by_member_id VARCHAR(40) DEFAULT '',
    approved_by VARCHAR(150),
    approved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. ตารางแนวโน้มราคาข้าว (ของวันนี้ และ วันพรุ่งนี้)
CREATE TABLE rice_market_trends (
    variety_code VARCHAR(30) PRIMARY KEY,
    variety_name VARCHAR(150) NOT NULL,
    price_today INT NOT NULL,
    price_tomorrow INT NOT NULL,
    price_per_kg DECIMAL(6, 2) NOT NULL,
    trend_direction VARCHAR(20) CHECK (trend_direction IN ('UP', 'DOWN', 'STABLE')),
    standard_moisture VARCHAR(30) DEFAULT '15%',
    market_note TEXT,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ข้อมูลเริ่มต้นแนวโน้มราคาข้าว (วันนี้ และ วันพรุ่งนี้)
INSERT INTO rice_market_trends (variety_code, variety_name, price_today, price_tomorrow, price_per_kg, trend_direction, market_note) VALUES
('RD6', 'ข้าวเหนียว กข6 (เมล็ดพันธุ์คัดพิเศษ)', 13500, 13800, 13.50, 'UP', 'ความต้องการเมล็ดพันธุ์ข้าวเหนียว กข6 สูงขึ้น แนวโน้มพรุ่งนี้ปรับขึ้น +300 บาท/ตัน'),
('KDML105', 'ข้าวหอมมะลิ 105', 15200, 15450, 15.20, 'UP', 'โรงสีรับซื้อต่อเนื่อง แนวโน้มวันพรุ่งนี้ขยับขึ้น +250 บาท/ตัน'),
('RD43', 'ข้าว กข43 (น้ำตาลต่ำ)', 12400, 12500, 12.40, 'UP', 'ราคาทรงตัวในเกณฑ์ดี วันพรุ่งนี้คาดการณ์ขยับขึ้น +100 บาท/ตัน'),
('RD79', 'ข้าว กข79 (พื้นนุ่ม)', 11200, 11150, 11.20, 'STABLE', 'ราคาหน้าโรงสีนิ่ง แนะนำตากลดความชื้นไม่เกิน 15% เพื่อได้ราคาเต็ม'),
('RICEBERRY', 'ข้าวไรซ์เบอร์รี่ (อินทรีย์ PGS)', 16800, 17000, 16.80, 'UP', 'ความต้องการข้าวเพื่อสุขภาพและเกษตรอินทรีย์เพิ่มขึ้นต่อเนื่อง')
ON CONFLICT (variety_code) DO NOTHING;

-- 10. ดัชนีเพิ่มประสิทธิภาพการค้นหาข้อมูล (Performance Indexes)
CREATE INDEX IF NOT EXISTS idx_farm_plots_member_id ON farm_plots(member_id);
CREATE INDEX IF NOT EXISTS idx_farm_plots_history_visibility ON farm_plots(history_visibility);
CREATE INDEX IF NOT EXISTS idx_farming_activity_logs_plot_id ON farming_activity_logs(plot_id);
CREATE INDEX IF NOT EXISTS idx_farming_activity_logs_is_public ON farming_activity_logs(is_public);
CREATE INDEX IF NOT EXISTS idx_crop_issue_reports_plot_id ON crop_issue_reports(plot_id);
CREATE INDEX IF NOT EXISTS idx_crop_issue_reports_target_audience ON crop_issue_reports(target_audience);
CREATE INDEX IF NOT EXISTS idx_crop_issue_reports_status ON crop_issue_reports(resolution_status);
CREATE INDEX IF NOT EXISTS idx_crop_issue_reports_workflow_stage ON crop_issue_reports(workflow_stage);
CREATE INDEX IF NOT EXISTS idx_crop_issue_reports_escalated ON crop_issue_reports(escalated_to_president);
CREATE INDEX IF NOT EXISTS idx_community_map_pins_approval_status ON community_map_pins(approval_status);
CREATE INDEX IF NOT EXISTS idx_rice_variety_requests_status ON rice_variety_requests(status);

-- =============================================================================
-- โครงสร้างฐานข้อมูล PostgreSQL & PostGIS
-- โครงการ: ระบบสารสนเทศกลุ่มเมล็ดพันธุ์ข้าวบ้านทุ่งล้อม ม.9
-- รองรับ:
--   1. โครงสร้างบุคลากร 28 คน (แอดมิน 1, ประธาน: นายอานุก, รองประธาน: นายวัชรา เดชอุปการ, สมาชิก 5, เกษตรกร 20)
--   2. ระบบเช็คดูไร่นาสมาชิกแต่ละคนว่ามีกี่ไร่และดูประวัติการปลูก
--   3. ระบบบันทึกการทำงานในการทำนา (กันลืม) แจ้งปัญหาแปลงนา และกระดานแบ่งปันข้อมูลการทำนา
--   4. แนวโน้มราคาข้าว (วันนี้ และ วันพรุ่งนี้) และสถานะฝนตก / ฝนแล้ง
--   5. ปักหมุดโรงสีข้าว (พร้อมราคา) และปักหมุดบริการชุมชน (รถไถ/รถดูดข้าว พร้อมรูปภาพและราคา/ชั่วโมง)
--   6. ตัวเช็คประวัติเอาไปแสดงเวลาไปขายข้าว (Digital Rice Sale Verification Certificate)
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
    verified_for_sale BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. ตารางแปลงนาและพิกัดดาวเทียม (GIS Plots - รองรับหลายแปลงต่อสมาชิก 1 คน และระบบล็อกกรอบหมุด)
CREATE TABLE farm_plots (
    plot_id VARCHAR(30) PRIMARY KEY,
    member_id VARCHAR(20) REFERENCES group_members(member_id) ON DELETE CASCADE,
    plot_name VARCHAR(150) NOT NULL,
    rice_variety_code VARCHAR(30) NOT NULL,
    planting_date DATE NOT NULL,
    plot_color VARCHAR(20) DEFAULT '#059669',
    area_rai INT NOT NULL,
    area_ngan INT DEFAULT 0,
    area_wa INT DEFAULT 0,
    decimal_rai DECIMAL(8, 2) NOT NULL,
    lock_frame_on_manual_size BOOLEAN DEFAULT FALSE,
    manual_size_note TEXT,
    history_visibility VARCHAR(30) DEFAULT 'PUBLIC_ALL' CHECK (history_visibility IN ('PUBLIC_ALL', 'PRIVATE_ALL', 'SELECTIVE')),
    issue_status VARCHAR(50) DEFAULT 'ปกติ',
    boundary_geom GEOMETRY(Polygon, 4326),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. ตารางบันทึกการทำนาตามระยะการเพาะปลูก (รองรับการเปิด/ปิดการมองเห็นรายบันทึก is_public)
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
    recorded_by VARCHAR(150),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. ตารางแจ้งปัญหาแปลงนาถึงกลุ่มองค์กร และแจ้งปัญหาระบบ/เสนอแนะถึงแอดมิน (พร้อมแนบแปลงนาต้นทาง)
CREATE TABLE crop_issue_reports (
    issue_id VARCHAR(40) PRIMARY KEY,
    plot_id VARCHAR(30) REFERENCES farm_plots(plot_id) ON DELETE SET NULL,
    plot_name VARCHAR(150) NOT NULL,
    plot_rai_info VARCHAR(100),
    owner_name VARCHAR(150) NOT NULL,
    rice_variety_name VARCHAR(100),
    report_date VARCHAR(50) NOT NULL,
    target_audience VARCHAR(30) DEFAULT 'GROUP_ORG' CHECK (target_audience IN ('GROUP_ORG', 'SYSTEM_ADMIN')),
    target_label VARCHAR(150) DEFAULT 'แจ้งปัญหาแปลงนาถึงกลุ่มเมล็ดพันธุ์ข้าว',
    issue_type VARCHAR(100) NOT NULL,
    severity_level VARCHAR(50) DEFAULT 'ปานกลาง',
    symptom_detail TEXT NOT NULL,
    solution_detail TEXT NOT NULL,
    plot_coords VARCHAR(80), -- พิกัดแปลงนาต้นทาง (lat, lng)
    photo_url TEXT, -- ภาพหลักฐานประกอบการแจ้งปัญหาโรคพืชหรือขอรับต้นกล้า
    resolution_status VARCHAR(50) DEFAULT 'รอดำเนินการ' CHECK (resolution_status IN ('รอดำเนินการ', 'กำลังตรวจสอบ', 'กำลังติดตาม', 'แก้ไขแล้ว')),
    escalated_to_president BOOLEAN DEFAULT FALSE, -- ส่งต่อเคสขอต้นกล้า/แปลงใหญ่ให้ประธานกลุ่มพิจารณา
    escalated_by VARCHAR(150),
    likes_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. ตารางกระดานแบ่งปันข้อมูลและเทคนิคในการทำนา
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

-- 6. ตารางปักหมุดโรงสีข้าวและบริการชุมชน (รถไถ / รถดูดข้าว พร้อมรูปภาพและราคา/ชั่วโมง)
CREATE TABLE community_map_pins (
    pin_id VARCHAR(40) PRIMARY KEY,
    pin_category VARCHAR(30) NOT NULL CHECK (pin_category IN ('MILL', 'TRACTOR', 'SUCTION', 'OTHER')),
    category_label VARCHAR(100) NOT NULL,
    pin_name VARCHAR(200) NOT NULL,
    owner_name VARCHAR(150) NOT NULL,
    phone_number VARCHAR(30),
    price_rate VARCHAR(150) NOT NULL, -- เช่น 11,500 บาท/ตัน หรือ 450 บาท/ชั่วโมง
    moisture_or_condition VARCHAR(200),
    detail_description TEXT NOT NULL, -- แสดงรายละเอียดและราคา/ชั่วโมงในส่วนอธิบาย
    image_data_url TEXT,
    latitude DECIMAL(10, 6) NOT NULL,
    longitude DECIMAL(10, 6) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. ตารางแนวโน้มราคาข้าว (ของวันนี้ และ วันพรุ่งนี้)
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
('RD79', 'ข้าว กข79 (พื้นนุ่ม)', 11200, 11150, 11.20, 'STABLE', 'ราคาหน้าโรงสีนิ่ง แนะนำตากลดความชื้นไม่เกิน 15% เพื่อได้ราคาเต็ม');

-- 8. ดัชนีเพิ่มประสิทธิภาพการค้นหาข้อมูล (Performance Indexes)
CREATE INDEX IF NOT EXISTS idx_farm_plots_member_id ON farm_plots(member_id);
CREATE INDEX IF NOT EXISTS idx_farm_plots_history_visibility ON farm_plots(history_visibility);
CREATE INDEX IF NOT EXISTS idx_farming_activity_logs_plot_id ON farming_activity_logs(plot_id);
CREATE INDEX IF NOT EXISTS idx_farming_activity_logs_is_public ON farming_activity_logs(is_public);
CREATE INDEX IF NOT EXISTS idx_crop_issue_reports_plot_id ON crop_issue_reports(plot_id);
CREATE INDEX IF NOT EXISTS idx_crop_issue_reports_target_audience ON crop_issue_reports(target_audience);
CREATE INDEX IF NOT EXISTS idx_crop_issue_reports_status ON crop_issue_reports(resolution_status);
CREATE INDEX IF NOT EXISTS idx_crop_issue_reports_escalated ON crop_issue_reports(escalated_to_president);


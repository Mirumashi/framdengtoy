-- =====================================================================
-- Smart Rice Farm Management System (Huai Ma Model)
-- Database Architecture: PostgreSQL 15+ / Supabase
-- Focused Scope: Rice Varieties (กข43, ขาวดอกมะลิ105, กข6, กข79, ไรซ์เบอร์รี่)
--                Auth with Email Verification & Password
--                Interactive GIS Polygon & Thai Land Units
--                Smart Fertilizer (46-0-0, 16-20-0, 15-15-15) & AWD Water Schedule
-- =====================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 2. ENUM TYPES
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('FARMER', 'LEADER', 'ADVISOR');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE rice_variety AS ENUM (
        'RD43',        -- ข้าว กข43 (ดัชนีน้ำตาลปานกลางค่อนข้างต่ำ 95-105 วัน)
        'KDML105',     -- ข้าวหอมมะลิ 105 (ข้าวไวแสง กลิ่นหอม 120 วัน)
        'RD6',         -- ข้าวเหนียว กข6 (ไวแสง นุ่ม หอม 130 วัน)
        'RD79',        -- ข้าว กข79 (ข้าวนุ่มไม่ไวแสง ผลผลิตสูง 110-120 วัน)
        'RICEBERRY'    -- ข้าวไรซ์เบอร์รี่ (โภชนาการสูง ปลูกอินทรีย์ 120-130 วัน)
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE terrain_type AS ENUM (
        'LOWLAND_WATERLOGGED', -- ที่ลุ่มน้ำขังง่าย (ต้องคุมระดับน้ำ AWD อย่างเคร่งครัด)
        'UPLAND',              -- ที่ดอน (น้ำระบายเร็ว ต้องหมั่นตรวจท่อแกล้งข้าว)
        'CLAY_SOIL',           -- ดินเหนียว (เหมาะทำนาข้าว อุ้มน้ำดีที่สุด)
        'LOAM_SOIL'            -- ดินร่วน
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE activity_type AS ENUM (
        'LAND_PREPARATION',  -- เตรียมดิน ย่ำเทือก ติดตั้งท่อแกล้งข้าว
        'FERTILIZE_CYCLE_1', -- ใส่ปุ๋ยรอบ 1 (ระยะแตกกอ 20-25 วัน)
        'AWD_DRYING',        -- เริ่มแกล้งข้าว ปล่อยน้ำแห้ง
        'FERTILIZE_CYCLE_2', -- ใส่ปุ๋ยรอบ 2 (ระยะรับท้อง 50-55 วัน ห้ามขาดน้ำ)
        'WATER_DRAIN',       -- ระบายน้ำแห้งสนิทก่อนเกี่ยว 10-15 วัน
        'HARVEST'            -- เก็บเกี่ยว
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 3. DROP TABLES IF EXISTS (CLEAN RESET)
DROP TABLE IF EXISTS official_advisories CASCADE;
DROP TABLE IF EXISTS transactions CASCADE;
DROP TABLE IF EXISTS rice_activities CASCADE;
DROP TABLE IF EXISTS rice_cycles CASCADE;
DROP TABLE IF EXISTS farms CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- 4. TABLE: USERS (AUTH & EMAIL VERIFICATION)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(120) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    phone_number VARCHAR(20) NOT NULL,
    role user_role NOT NULL DEFAULT 'FARMER',
    community VARCHAR(150) DEFAULT 'ศูนย์ข้าวชุมชนตำบลห้วยม้า อ.เมือง จ.แพร่',
    is_email_verified BOOLEAN DEFAULT FALSE,
    verification_code VARCHAR(10),
    verification_token VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 5. TABLE: FARMS (GIS POLYGON & THAI LAND UNITS)
-- 1 ไร่ = 1,600 ตร.ม. | 1 งาน = 400 ตร.ม. | 1 ตารางวา = 4 ตร.ม.
CREATE TABLE farms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    farm_name VARCHAR(120) NOT NULL,
    size_sqm NUMERIC(12, 2) NOT NULL CHECK (size_sqm > 0),
    size_rai INT GENERATED ALWAYS AS (FLOOR(size_sqm / 1600)::INT) STORED,
    size_ngan INT GENERATED ALWAYS AS (FLOOR(MOD(size_sqm, 1600) / 400)::INT) STORED,
    size_wah NUMERIC(6, 2) GENERATED ALWAYS AS (ROUND((MOD(MOD(size_sqm, 1600), 400) / 4)::NUMERIC, 2)) STORED,
    decimal_rai NUMERIC(8, 2) GENERATED ALWAYS AS (ROUND((size_sqm / 1600)::NUMERIC, 2)) STORED,
    terrain terrain_type NOT NULL DEFAULT 'CLAY_SOIL',
    soil_ph NUMERIC(3, 1) DEFAULT 6.2,
    gps_coordinates JSONB NOT NULL, -- GeoJSON or [[lat, lng], ...]
    perimeter_meters NUMERIC(10, 2), -- เส้นรอบรูปคันนา (เมตร)
    awd_pipe_installed BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 6. TABLE: RICE_CYCLES (RICE SEASON ENGINE)
CREATE TABLE rice_cycles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    variety rice_variety NOT NULL,
    plant_date DATE NOT NULL,
    expected_harvest_date DATE NOT NULL,
    fertilizer_round_1_date DATE NOT NULL,
    fertilizer_round_2_date DATE NOT NULL,
    drain_date DATE NOT NULL,
    est_water_saving_m3 NUMERIC(10, 2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 7. TABLE: RICE_ACTIVITIES (AWD CHECKLIST & TIMELINE)
CREATE TABLE rice_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cycle_id UUID NOT NULL REFERENCES rice_cycles(id) ON DELETE CASCADE,
    activity_type activity_type NOT NULL,
    target_age_day INT NOT NULL,
    scheduled_date DATE NOT NULL,
    completed_date DATE,
    title VARCHAR(150) NOT NULL,
    details TEXT,
    fertilizer_formula VARCHAR(30), -- e.g. 46-0-0, 16-20-0, 15-15-15
    fertilizer_amount_kg NUMERIC(8, 2),
    fertilizer_bags NUMERIC(6, 1),
    water_target_cm VARCHAR(30),   -- e.g. "ขังน้ำ 5-10 ซม.", "แกล้งข้าวปล่อยแห้ง (-15 ซม.)"
    is_completed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. TABLE: TRANSACTIONS (EXPENSE & INCOME)
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
    type VARCHAR(10) NOT NULL CHECK (type IN ('INCOME', 'EXPENSE')),
    category VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL,
    trx_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 9. TABLE: OFFICIAL_ADVISORIES
CREATE TABLE official_advisories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    severity VARCHAR(20) NOT NULL DEFAULT 'WARNING',
    message TEXT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 10. INDEXES
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_farms_user ON farms(user_id);
CREATE INDEX idx_rice_cycles_farm ON rice_cycles(farm_id);
CREATE INDEX idx_rice_activities_cycle ON rice_activities(cycle_id);

-- 11. SEED DATA (ศูนย์ข้าวชุมชนตำบลห้วยม้า)
-- Passwords hashed: 'password123'
INSERT INTO users (id, email, password_hash, full_name, phone_number, role, is_email_verified) VALUES
('11111111-1111-1111-1111-111111111111', 'somkhuan@huaima.org', '$2a$10$wT8zY8aVj1d6v6V/9g1fauO0fL8VqR5l0/G8A6Q0P9iVjKzXqL2eS', 'นายสมควร มีทรัพย์', '081-234-5678', 'FARMER', TRUE),
('22222222-2222-2222-2222-222222222222', 'boonsong@huaima.org', '$2a$10$wT8zY8aVj1d6v6V/9g1fauO0fL8VqR5l0/G8A6Q0P9iVjKzXqL2eS', 'กำนันบุญส่ง รักษ์ดิน', '089-876-5432', 'LEADER', TRUE),
('33333333-3333-3333-3333-333333333333', 'kanda@doae.go.th', '$2a$10$wT8zY8aVj1d6v6V/9g1fauO0fL8VqR5l0/G8A6Q0P9iVjKzXqL2eS', 'นส.กานดา สุขเกษม', '086-555-4321', 'ADVISOR', TRUE);

-- แปลงนาของลุงสมควร
INSERT INTO farms (id, user_id, farm_name, size_sqm, terrain, soil_ph, gps_coordinates, perimeter_meters, awd_pipe_installed) VALUES
('aaaa1111-aaaa-1111-aaaa-111111111111', '11111111-1111-1111-1111-111111111111', 'แปลงนาม่อนหินแก้ว 1 (ข้าว กข43)', 24000.00, 'CLAY_SOIL', 6.2, '[[18.2341, 100.1872], [18.2370, 100.1895], [18.2355, 100.1920], [18.2325, 100.1890]]'::jsonb, 680.0, TRUE),
('bbbb2222-bbbb-2222-bbbb-222222222222', '11111111-1111-1111-1111-111111111111', 'แปลงนาม่อนหินแก้ว 2 (ข้าวหอมมะลิ 105)', 16000.00, 'CLAY_SOIL', 6.4, '[[18.2380, 100.1900], [18.2405, 100.1920], [18.2395, 100.1945], [18.2370, 100.1925]]'::jsonb, 540.0, TRUE);

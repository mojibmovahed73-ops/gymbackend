-- ============================================================
-- GYM MANAGEMENT SYSTEM — PostgreSQL Schema
-- Tables: 38
-- ============================================================ 

-- ============================================================
-- 1. CORE / AUTH
-- ============================================================

CREATE TABLE roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Staff = manager, receptionist, admin etc.
CREATE TABLE staff (
    id SERIAL PRIMARY KEY,
    role_id INT NOT NULL REFERENCES roles(id),
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50),
    email VARCHAR(100) UNIQUE NOT NULL,
    phone VARCHAR(20),
    password_hash TEXT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE settings (
    id SERIAL PRIMARY KEY,
    key VARCHAR(100) UNIQUE NOT NULL,
    value TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 2. AUDIT LOG
-- ============================================================

CREATE TABLE audit_logs (
    id SERIAL PRIMARY KEY,
    staff_id INT REFERENCES staff(id) ON DELETE SET NULL,
    action VARCHAR(50) NOT NULL,          -- INSERT / UPDATE / DELETE / LOGIN
    table_name VARCHAR(50),
    record_id INT,
    old_data JSONB,
    new_data JSONB,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 3. MEMBERS
-- ============================================================

CREATE TABLE members (
    id SERIAL PRIMARY KEY,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50),
    email VARCHAR(100) UNIQUE,
    phone VARCHAR(20),
    gender VARCHAR(10),
    date_of_birth DATE,
    address TEXT,
    profile_photo_url TEXT,
    status VARCHAR(20) DEFAULT 'active',  -- active / inactive / suspended
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE emergency_contacts (
    id SERIAL PRIMARY KEY,
    member_id INT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    relation VARCHAR(50),
    phone VARCHAR(20) NOT NULL
);

-- ============================================================
-- 4. TRAINERS
-- ============================================================

CREATE TABLE trainers (
    id SERIAL PRIMARY KEY,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50),
    email VARCHAR(100) UNIQUE,
    phone VARCHAR(20),
    bio TEXT,
    profile_photo_url TEXT,
    salary DECIMAL(10,2),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE specializations (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL
);

CREATE TABLE trainer_specializations (
    trainer_id INT NOT NULL REFERENCES trainers(id) ON DELETE CASCADE,
    specialization_id INT NOT NULL REFERENCES specializations(id) ON DELETE CASCADE,
    PRIMARY KEY (trainer_id, specialization_id)
);

-- ============================================================
-- 5. MEMBERSHIP PLANS & SUBSCRIPTIONS
-- ============================================================

CREATE TABLE plans (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    price DECIMAL(10,2) NOT NULL,
    duration_days INT NOT NULL,
    max_classes_per_week INT,        -- NULL = unlimited
    includes_pt BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE subscriptions (
    id SERIAL PRIMARY KEY,
    member_id INT NOT NULL REFERENCES members(id),
    plan_id INT NOT NULL REFERENCES plans(id),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status VARCHAR(20) DEFAULT 'active',  -- active / expired / cancelled / frozen
    frozen_at DATE,
    unfrozen_at DATE,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 6. ATTENDANCE / CHECK-IN
-- ============================================================

CREATE TABLE attendance (
    id SERIAL PRIMARY KEY,
    member_id INT NOT NULL REFERENCES members(id),
    checked_in_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    checked_out_at TIMESTAMP,
    method VARCHAR(30) DEFAULT 'manual',  -- manual / card / qr_code
    staff_id INT REFERENCES staff(id) ON DELETE SET NULL
);

-- ============================================================
-- 7. CLASSES
-- ============================================================

CREATE TABLE class_types (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL,
    description TEXT
);

CREATE TABLE rooms (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    capacity INT NOT NULL
);

CREATE TABLE classes (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    class_type_id INT REFERENCES class_types(id),
    trainer_id INT REFERENCES trainers(id),
    description TEXT
);

CREATE TABLE class_schedules (
    id SERIAL PRIMARY KEY,
    class_id INT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
    room_id INT REFERENCES rooms(id),
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP NOT NULL,
    max_capacity INT,
    is_cancelled BOOLEAN DEFAULT FALSE
);

CREATE TABLE class_bookings (
    id SERIAL PRIMARY KEY,
    schedule_id INT NOT NULL REFERENCES class_schedules(id) ON DELETE CASCADE,
    member_id INT NOT NULL REFERENCES members(id),
    status VARCHAR(20) DEFAULT 'booked',  -- booked / attended / cancelled / no_show
    booked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (schedule_id, member_id)
);

-- ============================================================
-- 8. PERSONAL TRAINING SESSIONS (1-on-1)
-- ============================================================

CREATE TABLE pt_packages (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    session_count INT NOT NULL,       -- e.g. 10 sessions
    price DECIMAL(10,2) NOT NULL,
    validity_days INT NOT NULL,       -- how long the package is valid
    is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE pt_enrollments (
    id SERIAL PRIMARY KEY,
    member_id INT NOT NULL REFERENCES members(id),
    trainer_id INT NOT NULL REFERENCES trainers(id),
    package_id INT NOT NULL REFERENCES pt_packages(id),
    sessions_remaining INT NOT NULL,
    start_date DATE NOT NULL,
    expiry_date DATE NOT NULL,
    status VARCHAR(20) DEFAULT 'active',  -- active / completed / expired
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE pt_sessions (
    id SERIAL PRIMARY KEY,
    enrollment_id INT NOT NULL REFERENCES pt_enrollments(id),
    scheduled_at TIMESTAMP NOT NULL,
    duration_minutes INT DEFAULT 60,
    status VARCHAR(20) DEFAULT 'scheduled',  -- scheduled / completed / cancelled / no_show
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 9. DIET & NUTRITION PLANS
-- ============================================================

CREATE TABLE nutrition_plans (
    id SERIAL PRIMARY KEY,
    member_id INT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    trainer_id INT REFERENCES trainers(id) ON DELETE SET NULL,
    title VARCHAR(100) NOT NULL,
    goal VARCHAR(50),                 -- weight_loss / muscle_gain / maintenance
    start_date DATE,
    end_date DATE,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE nutrition_meals (
    id SERIAL PRIMARY KEY,
    plan_id INT NOT NULL REFERENCES nutrition_plans(id) ON DELETE CASCADE,
    meal_name VARCHAR(100) NOT NULL,  -- Breakfast / Lunch / Pre-workout etc.
    meal_time VARCHAR(30),
    calories INT,
    protein_g DECIMAL(6,2),
    carbs_g DECIMAL(6,2),
    fat_g DECIMAL(6,2),
    description TEXT
);

-- Body measurements / progress tracking
CREATE TABLE body_measurements (
    id SERIAL PRIMARY KEY,
    member_id INT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    measured_at DATE NOT NULL DEFAULT CURRENT_DATE,
    weight_kg DECIMAL(5,2),
    height_cm DECIMAL(5,2),
    body_fat_pct DECIMAL(4,2),
    muscle_mass_kg DECIMAL(5,2),
    bmi DECIMAL(4,2),
    waist_cm DECIMAL(5,2),
    chest_cm DECIMAL(5,2),
    notes TEXT
);

-- ============================================================
-- 10. PAYMENTS
-- ============================================================

CREATE TABLE payment_methods (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL   -- cash / card / bank_transfer / online
);

CREATE TABLE invoices (
    id SERIAL PRIMARY KEY,
    member_id INT NOT NULL REFERENCES members(id),
    subscription_id INT REFERENCES subscriptions(id),
    pt_enrollment_id INT REFERENCES pt_enrollments(id),
    order_id INT,                      -- references orders(id), set via FK below
    total_amount DECIMAL(10,2) NOT NULL,
    discount DECIMAL(10,2) DEFAULT 0,
    tax DECIMAL(10,2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'pending',  -- pending / paid / cancelled / refunded
    due_date DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE payments (
    id SERIAL PRIMARY KEY,
    invoice_id INT NOT NULL REFERENCES invoices(id),
    method_id INT REFERENCES payment_methods(id),
    amount DECIMAL(10,2) NOT NULL,
    reference_code VARCHAR(100),       -- bank ref / receipt no.
    paid_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- 11. TRAINER PAYROLL
-- ============================================================

CREATE TABLE trainer_payroll (
    id SERIAL PRIMARY KEY,
    trainer_id INT NOT NULL REFERENCES trainers(id),
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    base_salary DECIMAL(10,2),
    bonus DECIMAL(10,2) DEFAULT 0,
    deductions DECIMAL(10,2) DEFAULT 0,
    total_paid DECIMAL(10,2),
    paid_at TIMESTAMP,
    notes TEXT
);

-- ============================================================
-- 12. RETAIL / SHOP
-- ============================================================

CREATE TABLE product_categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL
);

CREATE TABLE products (
    id SERIAL PRIMARY KEY,
    category_id INT REFERENCES product_categories(id),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    price DECIMAL(10,2) NOT NULL,
    stock INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE orders (
    id SERIAL PRIMARY KEY,
    member_id INT REFERENCES members(id),
    staff_id INT REFERENCES staff(id),
    total DECIMAL(10,2) NOT NULL,
    status VARCHAR(20) DEFAULT 'completed',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE order_items (
    id SERIAL PRIMARY KEY,
    order_id INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INT NOT NULL REFERENCES products(id),
    quantity INT NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL  -- price at time of sale
);

-- Add FK from invoices to orders (after orders table exists)
ALTER TABLE invoices ADD CONSTRAINT fk_invoice_order
    FOREIGN KEY (order_id) REFERENCES orders(id);

-- ============================================================
-- 13. EQUIPMENT
-- ============================================================

CREATE TABLE equipment (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    category VARCHAR(50),
    purchase_date DATE,
    warranty_until DATE,
    status VARCHAR(20) DEFAULT 'operational',  -- operational / maintenance / retired
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE equipment_maintenance (
    id SERIAL PRIMARY KEY,
    equipment_id INT NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
    reported_by INT REFERENCES staff(id),
    description TEXT NOT NULL,
    maintenance_date DATE NOT NULL,
    cost DECIMAL(10,2),
    resolved BOOLEAN DEFAULT FALSE
);

-- ============================================================
-- END OF SCHEMA — 38 TABLES
-- ============================================================
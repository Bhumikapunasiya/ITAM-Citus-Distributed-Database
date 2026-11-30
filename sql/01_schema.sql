
-- =========================================
-- IT ASSET MANAGEMENT DATABASE
-- =========================================

-- 1. REFERENCE TABLES

CREATE TABLE IF NOT EXISTS asset_status (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS asset_type (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS asset_class (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS location (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS vendor (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    person_in_charge VARCHAR(150)
);

CREATE TABLE IF NOT EXISTS manufacturer (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS app_role (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS asset_group (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100),
    parent_group_id UUID REFERENCES asset_group(id)
);

CREATE TABLE IF NOT EXISTS app_user (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username TEXT UNIQUE,
    group_id UUID REFERENCES asset_group(id),
    role_id UUID REFERENCES app_role(id)
);

-- 2. OPERATIONAL TABLES

CREATE TABLE IF NOT EXISTS device_asset (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150),
    serial_number VARCHAR(150),
    responsible_user_id UUID REFERENCES app_user(id),
    asset_status_id UUID REFERENCES asset_status(id),
    asset_type_id UUID REFERENCES asset_type(id),
    asset_class_id UUID REFERENCES asset_class(id),
    location_id UUID REFERENCES location(id),
    vendor_id UUID REFERENCES vendor(id),
    manufacturer_id UUID REFERENCES manufacturer(id)
);

CREATE TABLE IF NOT EXISTS software_asset (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150),
    version VARCHAR(100),
    responsible_user_id UUID REFERENCES app_user(id),
    asset_status_id UUID REFERENCES asset_status(id),
    asset_type_id UUID REFERENCES asset_type(id),
    asset_class_id UUID REFERENCES asset_class(id),
    location_id UUID REFERENCES location(id),
    vendor_id UUID REFERENCES vendor(id),
    manufacturer_id UUID REFERENCES manufacturer(id)
);

CREATE TABLE IF NOT EXISTS hardware_asset (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150),
    serial_number VARCHAR(150),
    responsible_user_id UUID REFERENCES app_user(id),
    asset_status_id UUID REFERENCES asset_status(id),
    asset_type_id UUID REFERENCES asset_type(id),
    asset_class_id UUID REFERENCES asset_class(id),
    location_id UUID REFERENCES location(id),
    vendor_id UUID REFERENCES vendor(id),
    manufacturer_id UUID REFERENCES manufacturer(id)
);

CREATE TABLE IF NOT EXISTS license_asset (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150),
    serial_key VARCHAR(200),
    responsible_user_id UUID REFERENCES app_user(id),
    asset_status_id UUID REFERENCES asset_status(id),
    asset_type_id UUID REFERENCES asset_type(id),
    asset_class_id UUID REFERENCES asset_class(id),
    location_id UUID REFERENCES location(id),
    vendor_id UUID REFERENCES vendor(id),
    manufacturer_id UUID REFERENCES manufacturer(id)
);

CREATE TABLE IF NOT EXISTS loan (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    status VARCHAR(50),
    loan_start_date TIMESTAMPTZ,
    expected_return_date TIMESTAMPTZ,
    responsible_user_id UUID REFERENCES app_user(id)
);

CREATE TABLE IF NOT EXISTS mutation (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    status VARCHAR(50),
    from_location_id UUID REFERENCES location(id),
    to_location_id UUID REFERENCES location(id),
    responsible_user_id UUID REFERENCES app_user(id)
);

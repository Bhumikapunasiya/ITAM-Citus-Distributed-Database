
-- ==========================================
-- Citus Distribution Configuration
-- Research Paper Implementation
-- ==========================================

-- STEP 1: Remove foreign keys temporarily

ALTER TABLE device_asset
DROP CONSTRAINT IF EXISTS device_asset_responsible_user_id_fkey;

ALTER TABLE hardware_asset
DROP CONSTRAINT IF EXISTS hardware_asset_responsible_user_id_fkey;

ALTER TABLE software_asset
DROP CONSTRAINT IF EXISTS software_asset_responsible_user_id_fkey;

ALTER TABLE license_asset
DROP CONSTRAINT IF EXISTS license_asset_responsible_user_id_fkey;

ALTER TABLE loan
DROP CONSTRAINT IF EXISTS loan_responsible_user_id_fkey;

ALTER TABLE mutation
DROP CONSTRAINT IF EXISTS mutation_responsible_user_id_fkey;


-- STEP 2: Create unique constraints including shard key

ALTER TABLE device_asset
DROP CONSTRAINT IF EXISTS device_asset_pkey;
ALTER TABLE device_asset
DROP CONSTRAINT IF EXISTS device_asset_user_asset_uq;
ALTER TABLE device_asset
ADD CONSTRAINT device_asset_user_asset_uq
UNIQUE (responsible_user_id, id);

ALTER TABLE hardware_asset
DROP CONSTRAINT IF EXISTS hardware_asset_pkey;
ALTER TABLE hardware_asset
DROP CONSTRAINT IF EXISTS hardware_asset_user_asset_uq;
ALTER TABLE hardware_asset
ADD CONSTRAINT hardware_asset_user_asset_uq
UNIQUE (responsible_user_id, id);

ALTER TABLE software_asset
DROP CONSTRAINT IF EXISTS software_asset_pkey;
ALTER TABLE software_asset
DROP CONSTRAINT IF EXISTS software_asset_user_asset_uq;
ALTER TABLE software_asset
ADD CONSTRAINT software_asset_user_asset_uq
UNIQUE (responsible_user_id, id);

ALTER TABLE license_asset
DROP CONSTRAINT IF EXISTS license_asset_pkey;
ALTER TABLE license_asset
DROP CONSTRAINT IF EXISTS license_asset_user_asset_uq;
ALTER TABLE license_asset
ADD CONSTRAINT license_asset_user_asset_uq
UNIQUE (responsible_user_id, id);

ALTER TABLE loan
DROP CONSTRAINT IF EXISTS loan_pkey;
ALTER TABLE loan
DROP CONSTRAINT IF EXISTS loan_user_asset_uq;
ALTER TABLE loan
ADD CONSTRAINT loan_user_asset_uq
UNIQUE (responsible_user_id, id);

ALTER TABLE mutation
DROP CONSTRAINT IF EXISTS mutation_pkey;
ALTER TABLE mutation
DROP CONSTRAINT IF EXISTS mutation_user_asset_uq;
ALTER TABLE mutation
ADD CONSTRAINT mutation_user_asset_uq
UNIQUE (responsible_user_id, id);


-- STEP 3: Remove incompatible username uniqueness
-- app_user is distributed by id

ALTER TABLE app_user
DROP CONSTRAINT IF EXISTS app_user_username_key;


-- STEP 4: Distribute app_user first

SELECT create_distributed_table(
    'app_user',
    'id',
    colocate_with => 'none'
);


-- STEP 5: Distribute operational tables
-- All co-located with app_user

SELECT create_distributed_table(
    'device_asset',
    'responsible_user_id',
    colocate_with => 'app_user'
);

SELECT create_distributed_table(
    'hardware_asset',
    'responsible_user_id',
    colocate_with => 'app_user'
);

SELECT create_distributed_table(
    'software_asset',
    'responsible_user_id',
    colocate_with => 'app_user'
);

SELECT create_distributed_table(
    'license_asset',
    'responsible_user_id',
    colocate_with => 'app_user'
);

SELECT create_distributed_table(
    'loan',
    'responsible_user_id',
    colocate_with => 'app_user'
);

SELECT create_distributed_table(
    'mutation',
    'responsible_user_id',
    colocate_with => 'app_user'
);


-- STEP 6: Restore foreign keys

ALTER TABLE device_asset
ADD CONSTRAINT device_asset_responsible_user_id_fkey
FOREIGN KEY (responsible_user_id) REFERENCES app_user(id);

ALTER TABLE hardware_asset
ADD CONSTRAINT hardware_asset_responsible_user_id_fkey
FOREIGN KEY (responsible_user_id) REFERENCES app_user(id);

ALTER TABLE software_asset
ADD CONSTRAINT software_asset_responsible_user_id_fkey
FOREIGN KEY (responsible_user_id) REFERENCES app_user(id);

ALTER TABLE license_asset
ADD CONSTRAINT license_asset_responsible_user_id_fkey
FOREIGN KEY (responsible_user_id) REFERENCES app_user(id);

ALTER TABLE loan
ADD CONSTRAINT loan_responsible_user_id_fkey
FOREIGN KEY (responsible_user_id) REFERENCES app_user(id);

ALTER TABLE mutation
ADD CONSTRAINT mutation_responsible_user_id_fkey
FOREIGN KEY (responsible_user_id) REFERENCES app_user(id);

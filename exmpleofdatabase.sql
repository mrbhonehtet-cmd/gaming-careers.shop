-- ============================================================================
-- FINAL REFINED SCHEMA — E-COMMERCE (Physical + Digital) / Supabase
-- Merges: base schema + transaction_amount/CORRECTION refinement + missing
--         RLS policies + storage bucket policies + new atomic RPC functions.
--
-- Blocks tagged "-- NEW" are the only ones you need to run if your DB
-- already has the tables from the original schema. Everything else is
-- included so this file is the single source of truth going forward.
-- ============================================================================

-- ==========================================
-- UTILITY: AUTO-UPDATE TIMESTAMP TRIGGER
-- ==========================================
CREATE OR REPLACE FUNCTION update_modified_column()
RETURNS TRIGGER AS $$ BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ==========================================
-- 1. USER PROFILES
-- ==========================================
CREATE TABLE seller_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE NOT NULL,
    shop_name VARCHAR(255) NOT NULL,
    telegram_chat_id BIGINT UNIQUE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE customer_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE NOT NULL,
    display_name VARCHAR(255),
    phone_number VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- 2. CATALOG
-- (description/image_url on categories and is_featured on products are
--  already native columns here — the earlier ALTER TABLE ... ADD COLUMN
--  statements for these are redundant and have been dropped)
-- ==========================================
CREATE TABLE categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    description TEXT,
    image_url TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    seller_id UUID REFERENCES seller_profiles(id) ON DELETE CASCADE NOT NULL,
    category_id UUID REFERENCES categories(id) ON DELETE SET NULL,

    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    description TEXT,
    product_type VARCHAR(20) NOT NULL CHECK (product_type IN ('PHYSICAL', 'DIGITAL')),
    images TEXT[] DEFAULT '{}',
    is_active BOOLEAN DEFAULT TRUE,
    is_featured BOOLEAN DEFAULT FALSE,

    base_price DECIMAL(12, 2) NOT NULL CHECK (base_price >= 0),
    discount_price DECIMAL(12, 2) CHECK (discount_price >= 0),
    discount_start_date TIMESTAMPTZ,
    discount_end_date TIMESTAMPTZ,

    -- PHYSICAL ONLY
    stock_quantity INTEGER DEFAULT 0 CHECK (stock_quantity >= 0),
    low_stock_threshold INTEGER DEFAULT 5,

    -- DIGITAL ONLY
    digital_delivery_type VARCHAR(50) CHECK (digital_delivery_type IN ('GAME_ITEM', 'GIFT_CARD', 'ACCOUNT', 'CODE')),
    requires_game_id BOOLEAN DEFAULT FALSE,
    game_id_label VARCHAR(100),
    game_id_placeholder VARCHAR(200),
    digital_instructions TEXT,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Normalize shared Dropbox links so public rendering can use the raw image
-- directly. This keeps the admin form and the DB in sync.
CREATE OR REPLACE FUNCTION normalize_dropbox_raw_url(p_url TEXT)
RETURNS TEXT AS $$
DECLARE
    v_url TEXT := TRIM(p_url);
BEGIN
    IF v_url IS NULL OR v_url = '' THEN
        RETURN v_url;
    END IF;

    IF v_url ILIKE 'https://www.dropbox.com/%' OR v_url ILIKE 'https://dropbox.com/%' THEN
        v_url := REGEXP_REPLACE(v_url, '([?&])dl=[01]', '\1raw=1', 'gi');
        IF v_url !~* '([?&])raw=1' THEN
            IF POSITION('?' IN v_url) > 0 THEN
                v_url := v_url || '&raw=1';
            ELSE
                v_url := v_url || '?raw=1';
            END IF;
        END IF;
    END IF;

    RETURN v_url;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION normalize_product_images_before_save()
RETURNS TRIGGER AS $$
DECLARE
    v_image TEXT;
    v_images TEXT[] := '{}';
BEGIN
    IF NEW.images IS NULL THEN
        NEW.images := '{}';
    END IF;

    FOREACH v_image IN ARRAY NEW.images LOOP
        v_images := array_append(v_images, normalize_dropbox_raw_url(v_image));
    END LOOP;

    NEW.images := v_images;

    IF COALESCE(cardinality(NEW.images), 0) > 3 THEN
        RAISE EXCEPTION 'Products can have at most 3 image URLs';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER normalize_product_images_before_save
BEFORE INSERT OR UPDATE ON products
FOR EACH ROW
EXECUTE FUNCTION normalize_product_images_before_save();

ALTER TABLE products
ADD CONSTRAINT products_max_three_images
CHECK (
    COALESCE(cardinality(images), 0) <= 3
);

-- ==========================================
-- 3. ORDERS
-- ==========================================
CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number VARCHAR(50) UNIQUE NOT NULL,
    customer_id UUID REFERENCES customer_profiles(id) ON DELETE CASCADE NOT NULL,

    subtotal DECIMAL(12, 2) NOT NULL,
    discount_amount DECIMAL(12, 2) DEFAULT 0,
    total_amount DECIMAL(12, 2) NOT NULL,

    status VARCHAR(30) NOT NULL DEFAULT 'PENDING_PAYMENT' CHECK (status IN (
        'PENDING_PAYMENT', 'PAYMENT_UPLOADED', 'PAYMENT_VERIFIED', 'PROCESSING', 'DELIVERED', 'CANCELLED', 'REFUNDED'
    )),

    customer_note TEXT,
    admin_note TEXT,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    paid_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ
);

CREATE TABLE order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID REFERENCES orders(id) ON DELETE CASCADE NOT NULL,
    product_id UUID REFERENCES products(id) ON DELETE SET NULL,
    seller_id UUID REFERENCES seller_profiles(id) NOT NULL,

    product_name VARCHAR(255) NOT NULL,
    product_type VARCHAR(20) NOT NULL CHECK (product_type IN ('PHYSICAL', 'DIGITAL')),

    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price DECIMAL(12, 2) NOT NULL,
    total_price DECIMAL(12, 2) NOT NULL,

    game_id VARCHAR(255),
    digital_code TEXT,
    digital_delivered BOOLEAN DEFAULT FALSE,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- 4. PAYMENTS (includes transaction_amount refinement)
-- ==========================================
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID REFERENCES orders(id) ON DELETE CASCADE UNIQUE NOT NULL,

    amount DECIMAL(12, 2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'MMK',
    transaction_amount DECIMAL(12, 2), -- buyer-claimed transferred amount

    qr_image_path TEXT,
    uploaded_at TIMESTAMPTZ,

    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'UPLOADED', 'APPROVED', 'REJECTED')),

    verified_by UUID REFERENCES seller_profiles(id),
    verified_at TIMESTAMPTZ,
    rejection_reason TEXT,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- 5. STOCK AUDIT LOG (includes CORRECTION refinement)
-- ==========================================
CREATE TABLE stock_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID REFERENCES products(id) ON DELETE CASCADE NOT NULL,
    order_id UUID REFERENCES orders(id) ON DELETE SET NULL, -- NULL = manual correction

    change_type VARCHAR(20) NOT NULL CHECK (change_type IN ('REDUCE', 'ADD', 'MANUAL', 'CORRECTION')),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    previous_stock INTEGER NOT NULL,
    new_stock INTEGER NOT NULL,

    changed_by UUID REFERENCES seller_profiles(id),
    note TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- 6. NOTIFICATION LOGS
-- ==========================================
CREATE TABLE notification_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
    seller_id UUID REFERENCES seller_profiles(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL,
    telegram_message_id BIGINT,
    is_sent BOOLEAN DEFAULT FALSE,
    sent_at TIMESTAMPTZ,
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- TRIGGERS
-- ==========================================
CREATE TRIGGER update_seller_profiles_modtime BEFORE UPDATE ON seller_profiles FOR EACH ROW EXECUTE FUNCTION update_modified_column();
CREATE TRIGGER update_customer_profiles_modtime BEFORE UPDATE ON customer_profiles FOR EACH ROW EXECUTE FUNCTION update_modified_column();
CREATE TRIGGER update_products_modtime BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION update_modified_column();
CREATE TRIGGER update_orders_modtime BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION update_modified_column();
CREATE TRIGGER update_payments_modtime BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION update_modified_column();

-- ==========================================
-- INDEXES
-- ==========================================
CREATE INDEX idx_products_type_active ON products(product_type, is_active);
CREATE INDEX idx_products_seller ON products(seller_id);
CREATE INDEX idx_orders_customer_status ON orders(customer_id, status);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_order_items_seller ON order_items(seller_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_stock_history_product ON stock_history(product_id);

-- ==========================================
-- RLS
-- ==========================================
ALTER TABLE seller_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_history ENABLE ROW LEVEL SECURITY;

-- CUSTOMER PROFILES
CREATE POLICY "Customers_read_own_profile" ON customer_profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Customers_insert_own_profile" ON customer_profiles FOR INSERT WITH CHECK (auth.uid() = user_id); -- NEW
CREATE POLICY "Customers_update_own_profile" ON customer_profiles FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id); -- NEW

-- PRODUCTS (public read; writes go through service role in Admin Dashboard server actions)
CREATE POLICY "Public_read_active_products" ON products FOR SELECT USING (is_active = TRUE);

-- ORDERS
CREATE POLICY "Customers_insert_own_orders" ON orders FOR INSERT WITH CHECK (
    customer_id = (SELECT id FROM customer_profiles WHERE user_id = auth.uid())
);
CREATE POLICY "Customers_read_own_orders" ON orders FOR SELECT USING (
    customer_id = (SELECT id FROM customer_profiles WHERE user_id = auth.uid())
);

-- ORDER ITEMS
CREATE POLICY "Customers_read_own_order_items" ON order_items FOR SELECT USING (
    order_id IN (SELECT id FROM orders WHERE customer_id = (SELECT id FROM customer_profiles WHERE user_id = auth.uid()))
);
CREATE POLICY "Customers_insert_own_order_items" ON order_items FOR INSERT WITH CHECK ( -- NEW
    order_id IN (SELECT id FROM orders WHERE customer_id = (SELECT id FROM customer_profiles WHERE user_id = auth.uid()))
);

-- PAYMENTS
CREATE POLICY "Customers_read_own_payments" ON payments FOR SELECT USING (
    order_id IN (SELECT id FROM orders WHERE customer_id = (SELECT id FROM customer_profiles WHERE user_id = auth.uid()))
);
CREATE POLICY "Customers_insert_own_payments" ON payments FOR INSERT WITH CHECK ( -- NEW
    order_id IN (SELECT id FROM orders WHERE customer_id = (SELECT id FROM customer_profiles WHERE user_id = auth.uid()))
);
-- Customer can only ever move a payment to UPLOADED with a receipt + amount attached.
-- They can never set APPROVED/REJECTED — that only happens via the RPCs below (service role).
CREATE POLICY "Customers_upload_payment_only" ON payments FOR UPDATE USING (
    order_id IN (SELECT id FROM orders WHERE customer_id = (SELECT id FROM customer_profiles WHERE user_id = auth.uid()))
) WITH CHECK (
    status = 'UPLOADED' AND
    qr_image_path IS NOT NULL AND
    transaction_amount IS NOT NULL AND
    uploaded_at IS NOT NULL
);

-- seller_profiles / stock_history: no policies -> denied by default for anon/authenticated,
-- only reachable via service role (Admin Dashboard server actions, Telegram Bot, RPCs below).

-- ==========================================
-- STORAGE: private "payment-qr" bucket policies -- NEW
-- (create the bucket itself in the Supabase Dashboard/Storage as PRIVATE first)
-- Path convention: {user_id}/{order_id}/{timestamp}.jpg
-- ==========================================
CREATE POLICY "Allow_upload_own_receipt" ON storage.objects FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'payment-qr' AND (storage.foldername(name))[1] = auth.uid()::text
);
CREATE POLICY "Allow_read_own_receipt" ON storage.objects FOR SELECT TO authenticated USING (
    bucket_id = 'payment-qr' AND (storage.foldername(name))[1] = auth.uid()::text
);

-- ============================================================================
-- ATOMIC APPROVAL/REJECTION/CORRECTION RPCs -- NEW
--
-- Why: Repo 2 (Admin Dashboard) and Repo 3 (Telegram Bot) both independently
-- implement "approve" logic. If a seller taps Approve on Telegram and on the
-- Dashboard within the same second, both processes read stock_quantity, both
-- subtract, and you double-reduce stock. Moving this into a single Postgres
-- function called via supabase.rpc() from BOTH repos removes the duplication
-- and uses row locking (FOR UPDATE) so the second caller either blocks until
-- the first commits (and then gets rejected because status already changed)
-- or errors instead of corrupting stock.
--
-- These are SECURITY DEFINER and EXECUTE is restricted to service_role only,
-- so they must be called with the Service Role Key from Repo 2 server code
-- or Repo 3 bot code — never from the browser/anon client.
-- ============================================================================

CREATE OR REPLACE FUNCTION approve_payment(p_order_id UUID, p_verified_by UUID)
RETURNS VOID AS $$
DECLARE
    v_item RECORD;
    v_current_stock INTEGER;
    v_new_stock INTEGER;
BEGIN
    PERFORM 1 FROM orders WHERE id = p_order_id AND status = 'PAYMENT_UPLOADED' FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order % not found or already processed', p_order_id;
    END IF;

    UPDATE payments
    SET status = 'APPROVED', verified_by = p_verified_by, verified_at = NOW()
    WHERE order_id = p_order_id;

    UPDATE orders
    SET status = 'PAYMENT_VERIFIED', paid_at = NOW()
    WHERE id = p_order_id;

    FOR v_item IN SELECT * FROM order_items WHERE order_id = p_order_id AND product_type = 'PHYSICAL' LOOP
        SELECT stock_quantity INTO v_current_stock FROM products WHERE id = v_item.product_id FOR UPDATE;
        v_new_stock := v_current_stock - v_item.quantity;

        UPDATE products SET stock_quantity = v_new_stock WHERE id = v_item.product_id;

        INSERT INTO stock_history (product_id, order_id, change_type, quantity, previous_stock, new_stock, changed_by, note)
        VALUES (v_item.product_id, p_order_id, 'REDUCE', v_item.quantity, v_current_stock, v_new_stock, p_verified_by, 'Order approved');
    END LOOP;
    -- DIGITAL items: nothing to do here. Mark digital_delivered = TRUE separately
    -- once the seller actually pastes/sends the code (Repo 2 or Repo 3 UI action).
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION reject_payment(p_order_id UUID, p_verified_by UUID, p_reason TEXT)
RETURNS VOID AS $$
BEGIN
    PERFORM 1 FROM orders WHERE id = p_order_id AND status = 'PAYMENT_UPLOADED' FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order % not found or already processed', p_order_id;
    END IF;

    UPDATE payments
    SET status = 'REJECTED', verified_by = p_verified_by, verified_at = NOW(), rejection_reason = p_reason
    WHERE order_id = p_order_id;

    UPDATE orders SET status = 'CANCELLED' WHERE id = p_order_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION correct_stock(p_product_id UUID, p_quantity INTEGER, p_changed_by UUID, p_note TEXT DEFAULT NULL)
RETURNS VOID AS $$
DECLARE
    v_current_stock INTEGER;
    v_new_stock INTEGER;
BEGIN
    SELECT stock_quantity INTO v_current_stock FROM products WHERE id = p_product_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Product % not found', p_product_id;
    END IF;

    v_new_stock := v_current_stock + p_quantity;
    UPDATE products SET stock_quantity = v_new_stock WHERE id = p_product_id;

    INSERT INTO stock_history (product_id, order_id, change_type, quantity, previous_stock, new_stock, changed_by, note)
    VALUES (p_product_id, NULL, 'CORRECTION', p_quantity, v_current_stock, v_new_stock, p_changed_by, COALESCE(p_note, 'Manual stock re-add'));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

REVOKE EXECUTE ON FUNCTION approve_payment(UUID, UUID) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION reject_payment(UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION correct_stock(UUID, INTEGER, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION approve_payment(UUID, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION reject_payment(UUID, UUID, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION correct_stock(UUID, INTEGER, UUID, TEXT) TO service_role;



----------------------------------------

-- admin acc add in supabase example 

-- INSERT INTO seller_profiles (user_id, shop_name, is_active)
-- VALUES ('55eaaf7f-7fd3-4bd8-9173-56c53a070c8f', 'My Admin Store', true);

-- new dropbox things for 

-- Drop the old constraint that only checked physical products
ALTER TABLE products DROP CONSTRAINT IF EXISTS physical_products_max_three_images;

-- Add the new constraint that applies to ALL products
ALTER TABLE products ADD CONSTRAINT products_max_three_images
CHECK (
    COALESCE(cardinality(images), 0) <= 3
);

-- Update the trigger function to throw the error for all product types
CREATE OR REPLACE FUNCTION normalize_product_images_before_save()
RETURNS TRIGGER AS $$
DECLARE
    v_image TEXT;
    v_images TEXT[] := '{}';
BEGIN
    IF NEW.images IS NULL THEN
        NEW.images := '{}';
    END IF;

    FOREACH v_image IN ARRAY NEW.images LOOP
        v_images := array_append(v_images, normalize_dropbox_raw_url(v_image));1
    END LOOP;

    NEW.images := v_images;

    IF COALESCE(cardinality(NEW.images), 0) > 3 THEN
        RAISE EXCEPTION 'Products can have at most 3 image URLs';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

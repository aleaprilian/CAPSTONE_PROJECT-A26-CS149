-- Migrasi idempoten: mendukung kanal penjualan dinamis yang dikelola admin dari halaman Profil.
-- Aman dijalankan berulang kali di Supabase SQL Editor tanpa menghapus data transaksi yang sudah ada.

-- 1. Simpan daftar kanal penjualan aktif secara permanen di tabel store_settings
ALTER TABLE store_settings
  ADD COLUMN IF NOT EXISTS kanal_aktif TEXT[] NOT NULL DEFAULT ARRAY['Toko Offline', 'WhatsApp', 'Instagram'];

DO $$ BEGIN
  ALTER TABLE store_settings
    ADD CONSTRAINT chk_store_settings_kanal
    CHECK (cardinality(kanal_aktif) BETWEEN 1 AND 8);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

UPDATE store_settings
SET kanal_aktif = ARRAY['Toko Offline', 'WhatsApp', 'Instagram']
WHERE id > 0 AND (kanal_aktif IS NULL OR cardinality(kanal_aktif) = 0);

-- 2. Ubah kolom stock_mutations.kanal dari enum kaku menjadi VARCHAR(50) agar kanal baru (mis. TikTok Shop, Shopee) bisa disimpan
ALTER TABLE stock_mutations
  DROP CONSTRAINT IF EXISTS chk_mutations_kanal_jenis;

ALTER TABLE stock_mutations
  ALTER COLUMN kanal TYPE VARCHAR(50) USING kanal::TEXT;

ALTER TABLE stock_mutations
  ADD CONSTRAINT chk_mutations_kanal_jenis CHECK (
    LENGTH(TRIM(kanal)) > 0 AND (
      (jenis = 'KELUAR' AND kanal <> 'Stok baru') OR
      (jenis = 'MASUK'  AND kanal IN ('Stok baru', 'Penyesuaian'))
    )
  );

-- 3. Perbarui stored functions agar menerima p_kanal TEXT tanpa konflik overload enum lama
DROP FUNCTION IF EXISTS record_stock_sale(BIGINT, BIGINT, INT, sales_channel, TIMESTAMPTZ);
DROP FUNCTION IF EXISTS record_stock_in(BIGINT, BIGINT, INT, sales_channel, TEXT);

CREATE OR REPLACE FUNCTION record_stock_sale(
  p_product_id BIGINT,
  p_user_id    BIGINT,
  p_jumlah     INT,
  p_kanal      TEXT,
  p_waktu      TIMESTAMPTZ DEFAULT NOW()
)
RETURNS TABLE (
  mutation_id BIGINT,
  product_id  BIGINT,
  sisa_stok   INT
) AS $$
DECLARE
  v_current_stock INT;
  v_mut_id        BIGINT;
BEGIN
  IF p_jumlah IS NULL OR p_jumlah <= 0 THEN
    RAISE EXCEPTION 'Jumlah terjual harus minimal 1 pcs.';
  END IF;

  SELECT stok_pcs INTO v_current_stock
  FROM products
  WHERE id = p_product_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produk dengan ID % tidak ditemukan.', p_product_id;
  END IF;

  IF v_current_stock = 0 THEN
    RAISE EXCEPTION 'Stok habis. Penjualan tidak dapat disimpan jika stok produk 0 pcs.';
  END IF;

  IF v_current_stock < p_jumlah THEN
    RAISE EXCEPTION 'Stok tidak mencukupi. Sisa stok saat ini: % pcs.', v_current_stock;
  END IF;

  UPDATE products
  SET stok_pcs = stok_pcs - p_jumlah
  WHERE id = p_product_id
  RETURNING stok_pcs INTO v_current_stock;

  INSERT INTO stock_mutations (product_id, user_id, jenis, jumlah, kanal, waktu_transaksi)
  VALUES (p_product_id, p_user_id, 'KELUAR', p_jumlah, TRIM(p_kanal), COALESCE(p_waktu, NOW()))
  RETURNING id INTO v_mut_id;

  RETURN QUERY SELECT v_mut_id, p_product_id, v_current_stock;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION record_stock_in(
  p_product_id BIGINT,
  p_user_id    BIGINT,
  p_jumlah     INT,
  p_kanal      TEXT DEFAULT 'Stok baru',
  p_catatan    TEXT DEFAULT NULL
)
RETURNS TABLE (
  mutation_id BIGINT,
  product_id  BIGINT,
  stok_baru   INT
) AS $$
DECLARE
  v_new_stock INT;
  v_mut_id    BIGINT;
BEGIN
  IF p_jumlah IS NULL OR p_jumlah <= 0 THEN
    RAISE EXCEPTION 'Jumlah stok masuk harus minimal 1 pcs.';
  END IF;

  UPDATE products
  SET stok_pcs = stok_pcs + p_jumlah
  WHERE id = p_product_id
  RETURNING stok_pcs INTO v_new_stock;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Produk dengan ID % tidak ditemukan.', p_product_id;
  END IF;

  INSERT INTO stock_mutations (product_id, user_id, jenis, jumlah, kanal, catatan)
  VALUES (p_product_id, p_user_id, 'MASUK', p_jumlah, TRIM(p_kanal), p_catatan)
  RETURNING id INTO v_mut_id;

  RETURN QUERY SELECT v_mut_id, p_product_id, v_new_stock;
END;
$$ LANGUAGE plpgsql;

import crypto from 'node:crypto';
import { hashOtpCode, hashPassword, verifyOtpHash, verifyPassword } from '../utils/authCrypto.js';
import { AppError } from '../utils/errors.js';
import { applyProductQuery, formatProductRecord } from '../utils/productQuery.js';
import { computeStockStatus, DEFAULT_LOW_STOCK_THRESHOLD } from '../utils/productValidation.js';

const PRODUCT_SELECT_FIELDS =
  'id, category_id, nama_produk, warna, ukuran, stok_pcs, foto_url, ai_detected_category, ai_detected_color, created_at, updated_at, categories(nama_kategori)';

function mapSupabaseError(error, fallbackMessage) {
  if (!error) return null;

  const msg = String(error.message || '');
  if (msg.includes('Stok habis')) {
    return new AppError(409, msg, 'OUT_OF_STOCK');
  }
  if (msg.includes('Stok tidak mencukupi')) {
    return new AppError(409, msg, 'INSUFFICIENT_STOCK');
  }
  if (msg.includes('tidak ditemukan')) {
    return new AppError(404, msg, 'PRODUCT_NOT_FOUND');
  }

  switch (error.code) {
    case '23505': {
      if (msg.includes('uq_users_email') || msg.includes('users_email')) {
        const err = new AppError(
          409,
          'Alamat email tersebut sudah digunakan oleh akun lain.',
          'DUPLICATE_EMAIL',
        );
        err.fieldErrors = { email: 'Alamat email sudah digunakan.' };
        return err;
      }
      if (msg.includes('nama_pengguna')) {
        const err = new AppError(
          409,
          'Nama pengguna tersebut sudah digunakan oleh akun lain.',
          'DUPLICATE_USERNAME',
        );
        err.fieldErrors = { nama_pengguna: 'Nama pengguna sudah digunakan.' };
        return err;
      }
      const err = new AppError(
        409,
        'Produk dengan kombinasi nama, warna, dan ukuran tersebut sudah terdaftar.',
        'DUPLICATE_PRODUCT_VARIANT',
      );
      err.fieldErrors = { nama_produk: 'Produk dengan nama, warna, dan ukuran yang sama sudah ada.' };
      return err;
    }
    case '23503':
      return new AppError(400, 'Referensi data (kategori/produk) tidak ditemukan.', 'INVALID_REFERENCE');
    case '23514':
    case '22P02':
      if (msg.includes('sales_channel') || msg.includes('chk_mutations_kanal_jenis')) {
        return new AppError(
          500,
          'Database Supabase masih membatasi kanal penjualan pada enum lama. Jalankan migrasi SQL database/migrations/20261216_dynamic_sales_channels.sql terlebih dahulu.',
          'SCHEMA_MIGRATION_REQUIRED',
        );
      }
      return new AppError(
        400,
        error.message || 'Data tidak memenuhi aturan validasi database.',
        'VALIDATION_ERROR',
      );
    default:
      return new AppError(500, fallbackMessage || error.message, 'DATABASE_ERROR');
  }
}

/**
 * Repositori penuh yang terhubung langsung ke PostgreSQL Supabase & Supabase Storage.
 */
export function createSupabaseProductRepository(supabase, authDefaults = {}) {
  const defaultUsername = authDefaults.defaultUsername || 'egi_royalthrift';
  const defaultEmail = authDefaults.defaultEmail || 'egi@royalstore.id';
  const defaultPassword = authDefaults.defaultPassword || 'royalstore123';
  const storageBucket = authDefaults.storageBucket || 'product-images';

  // State ringan di memori hanya untuk kanal aktif UI (email & OTP disimpan permanen di Supabase users)
  let activeChannels = ['Toko Offline', 'WhatsApp', 'Instagram'];

  function resolveUserEmail(userRow) {
    const raw = userRow?.email;
    return typeof raw === 'string' && raw.trim()
      ? raw.trim().toLowerCase()
      : defaultEmail.toLowerCase();
  }

  function isMissingColumnError(error) {
    return error?.code === '42703' || error?.code === 'PGRST204';
  }

  async function getPrimaryUser() {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .order('id', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error) throw mapSupabaseError(error, 'Gagal membaca akun pengguna.');
    if (data) return data;

    const basePayload = {
      nama_lengkap: 'Egi',
      nama_pengguna: defaultUsername,
      email: defaultEmail.toLowerCase(),
      password_hash: hashPassword(defaultPassword),
      nomor_whatsapp: '+62 852-7196-8290',
      nama_toko: 'Royal Thrift Store',
    };

    let { data: created, error: createErr } = await supabase
      .from('users')
      .insert(basePayload)
      .select('*')
      .single();

    if (createErr && isMissingColumnError(createErr)) {
      const { email: _ignoredEmail, ...legacyPayload } = basePayload;
      ({ data: created, error: createErr } = await supabase
        .from('users')
        .insert(legacyPayload)
        .select('*')
        .single());
    }

    if (createErr) throw mapSupabaseError(createErr, 'Gagal menyiapkan akun pengguna awal.');
    return created;
  }

  async function getPrimarySettings(userId) {
    const { data, error } = await supabase
      .from('store_settings')
      .select('*')
      .order('id', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (!error && data) return data;

    const uid = userId || (await getPrimaryUser()).id;
    const { data: created, error: createErr } = await supabase
      .from('store_settings')
      .insert({
        user_id: uid,
        bahasa: 'id',
        tema: 'light',
        batas_stok_menipis: DEFAULT_LOW_STOCK_THRESHOLD,
        notifikasi_aplikasi: true,
        pengingat_mingguan: true,
      })
      .select('*')
      .single();

    if (createErr) throw mapSupabaseError(createErr, 'Gagal menyiapkan pengaturan awal toko.');
    return created;
  }

  async function getLowStockThreshold() {
    const { data, error } = await supabase
      .from('store_settings')
      .select('batas_stok_menipis')
      .order('id', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (error || !data || typeof data.batas_stok_menipis !== 'number') {
      return DEFAULT_LOW_STOCK_THRESHOLD;
    }
    return data.batas_stok_menipis;
  }

  function normalizeJoinedRow(row, threshold) {
    const categoryName = row.categories?.nama_kategori || 'Tanpa Kategori';
    return formatProductRecord(row, categoryName, threshold);
  }

  function resolveActiveChannels(settingsRow) {
    if (Array.isArray(settingsRow?.kanal_aktif) && settingsRow.kanal_aktif.length > 0) {
      return [...settingsRow.kanal_aktif];
    }
    return [...activeChannels];
  }

  function buildSettingsBundle(userRow, settingsRow) {
    const userEmail = resolveUserEmail(userRow);
    const channels = resolveActiveChannels(settingsRow);
    return {
      profil: {
        id: userRow.id,
        namaLengkap: userRow.nama_lengkap,
        nama_lengkap: userRow.nama_lengkap,
        namaPengguna: userRow.nama_pengguna,
        nama_pengguna: userRow.nama_pengguna,
        email: userEmail,
        nomorWhatsapp: userRow.nomor_whatsapp,
        fotoUrl: userRow.foto_url,
        foto_url: userRow.foto_url,
        peran: userRow.peran,
      },
      toko: {
        namaToko: userRow.nama_toko,
        nama_toko: userRow.nama_toko,
        kanalAktif: channels,
        kanal_aktif: channels,
      },
      pengaturan: {
        bahasa: settingsRow.bahasa,
        tema: settingsRow.tema === 'dark' ? 'gelap' : 'terang',
        tema_kode: settingsRow.tema,
        batasMenipis: settingsRow.batas_stok_menipis,
        batas_stok_menipis: settingsRow.batas_stok_menipis,
        notifikasiAplikasi: settingsRow.notifikasi_aplikasi,
        notifikasi_aplikasi: settingsRow.notifikasi_aplikasi,
        pengingatRestock: settingsRow.pengingat_mingguan,
        pengingat_mingguan: settingsRow.pengingat_mingguan,
        hariPengingat: settingsRow.hari_pengingat,
        hari_pengingat: settingsRow.hari_pengingat,
        jamPengingat: settingsRow.jam_pengingat,
        jam_pengingat: settingsRow.jam_pengingat,
      },
    };
  }

  return {
    mode: 'supabase',

    async checkHealth() {
      const { count, error } = await supabase
        .from('products')
        .select('id', { count: 'exact', head: true });

      if (error) {
        throw mapSupabaseError(error, 'Gagal terhubung ke Supabase.');
      }
      return { ok: true, mode: 'supabase', total_products: count ?? 0 };
    },

    // --- AUTH & PROFILE ---
    async authenticateUser(identitas, kataSandi) {
      const user = await getPrimaryUser();
      const userEmail = resolveUserEmail(user);
      const cleanId = String(identitas || '').trim().toLowerCase();
      const validIds = [
        user.nama_pengguna.toLowerCase(),
        userEmail,
        user.nama_lengkap.toLowerCase(),
      ];

      const validPass = verifyPassword(kataSandi, user.password_hash, defaultPassword);
      if (!validIds.includes(cleanId) || !validPass) {
        throw new AppError(
          401,
          'Nama pengguna atau kata sandi salah. Periksa lalu coba lagi.',
          'INVALID_CREDENTIALS',
        );
      }

      return {
        id: user.id,
        nama: user.nama_lengkap,
        nama_pengguna: user.nama_pengguna,
        peran: user.peran,
        email: userEmail,
        foto_url: user.foto_url,
      };
    },

    async requestPasswordReset(email, { otpCode = '482913', otpSecret, ttlMinutes = 5 } = {}) {
      const user = await getPrimaryUser();
      const userEmail = resolveUserEmail(user);
      const clean = String(email || '').trim().toLowerCase();
      if (clean !== userEmail) {
        throw new AppError(
          404,
          'Email tidak terdaftar sebagai akun admin Royal Thrift Store.',
          'EMAIL_NOT_FOUND',
        );
      }

      const otpHash = hashOtpCode(userEmail, otpCode, otpSecret);
      const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString();

      const { error } = await supabase
        .from('users')
        .update({
          reset_otp_hash: otpHash,
          reset_otp_expires_at: expiresAt,
        })
        .eq('id', user.id);

      if (error) {
        if (isMissingColumnError(error)) {
          throw new AppError(
            500,
            'Kolom email/OTP belum tersedia di database Supabase. Jalankan migrasi SQL database/migrations/20261215_add_user_email_otp.sql terlebih dahulu.',
            'SCHEMA_MIGRATION_REQUIRED',
          );
        }
        throw mapSupabaseError(error, 'Gagal menyimpan kode verifikasi reset kata sandi.');
      }

      return {
        email: userEmail,
        nama: user.nama_lengkap,
        expires_at: expiresAt,
      };
    },

    async clearPasswordResetOtp() {
      const user = await getPrimaryUser();
      await supabase
        .from('users')
        .update({
          reset_otp_hash: null,
          reset_otp_expires_at: null,
        })
        .eq('id', user.id);
    },

    async verifyResetCode(email, kode, { otpSecret } = {}) {
      const user = await getPrimaryUser();
      const userEmail = resolveUserEmail(user);
      const clean = String(email || '').trim().toLowerCase();
      const cleanCode = String(kode || '').trim();

      if (clean !== userEmail) {
        throw new AppError(
          400,
          'Kode verifikasi salah. Periksa kode di email Anda lalu coba lagi.',
          'INVALID_OTP',
        );
      }

      if (!user.reset_otp_hash || !user.reset_otp_expires_at) {
        throw new AppError(
          400,
          'Kode verifikasi tidak ditemukan atau sudah digunakan. Kirim ulang kode baru.',
          'OTP_EXPIRED',
        );
      }

      if (new Date(user.reset_otp_expires_at).getTime() < Date.now()) {
        await supabase
          .from('users')
          .update({ reset_otp_hash: null, reset_otp_expires_at: null })
          .eq('id', user.id);
        throw new AppError(
          400,
          'Kode verifikasi sudah kedaluwarsa. Silakan kirim ulang kode baru.',
          'OTP_EXPIRED',
        );
      }

      if (!verifyOtpHash(userEmail, cleanCode, user.reset_otp_hash, otpSecret)) {
        throw new AppError(
          400,
          'Kode verifikasi salah. Periksa kode di email Anda lalu coba lagi.',
          'INVALID_OTP',
        );
      }

      return { email: userEmail };
    },

    async resetPasswordWithCode(email, kode, kataSandiBaru, { otpSecret } = {}) {
      await this.verifyResetCode(email, kode, { otpSecret });
      const user = await getPrimaryUser();
      const userEmail = resolveUserEmail(user);
      if (verifyPassword(kataSandiBaru, user.password_hash, defaultPassword)) {
        const err = new AppError(
          422,
          'Kata sandi baru harus berbeda dari kata sandi sebelumnya.',
          'SAME_PASSWORD',
        );
        err.fieldErrors = { kataSandiBaru: 'Kata sandi baru harus berbeda dari kata sandi sebelumnya.' };
        throw err;
      }
      const { error } = await supabase
        .from('users')
        .update({
          password_hash: hashPassword(kataSandiBaru),
          reset_otp_hash: null,
          reset_otp_expires_at: null,
        })
        .eq('id', user.id);
      if (error) throw mapSupabaseError(error, 'Gagal memperbarui kata sandi.');
      return { email: userEmail };
    },

    async changePassword(kataSandiSaatIni, kataSandiBaru) {
      const user = await getPrimaryUser();
      if (!verifyPassword(kataSandiSaatIni, user.password_hash, defaultPassword)) {
        const err = new AppError(
          403,
          'Kata sandi saat ini salah. Periksa lalu coba lagi.',
          'WRONG_CURRENT_PASSWORD',
        );
        err.fieldErrors = { kataSandiSaatIni: 'Kata sandi saat ini salah.' };
        throw err;
      }
      if (kataSandiSaatIni === kataSandiBaru) {
        const err = new AppError(
          422,
          'Kata sandi baru harus berbeda dari kata sandi saat ini.',
          'SAME_PASSWORD',
        );
        err.fieldErrors = { kataSandiBaru: 'Kata sandi baru harus berbeda dari kata sandi saat ini.' };
        throw err;
      }
      const { error } = await supabase
        .from('users')
        .update({ password_hash: hashPassword(kataSandiBaru) })
        .eq('id', user.id);
      if (error) throw mapSupabaseError(error, 'Gagal memperbarui kata sandi.');
      return true;
    },

    // --- SETTINGS & PROFILE ---
    async getSettingsBundle() {
      const user = await getPrimaryUser();
      const settings = await getPrimarySettings(user.id);
      return buildSettingsBundle(user, settings);
    },

    async updateProfile({ nama_lengkap, nama_pengguna, email, foto_url }) {
      const user = await getPrimaryUser();
      const patch = {};
      if (nama_lengkap !== undefined) patch.nama_lengkap = nama_lengkap;
      if (nama_pengguna !== undefined) patch.nama_pengguna = nama_pengguna;
      if (email !== undefined) {
        patch.email = email;
        if (resolveUserEmail(user) !== email) {
          patch.reset_otp_hash = null;
          patch.reset_otp_expires_at = null;
        }
      }
      if (foto_url !== undefined) patch.foto_url = foto_url;

      const { data, error } = await supabase
        .from('users')
        .update(patch)
        .eq('id', user.id)
        .select('*')
        .single();
      if (error) {
        if (isMissingColumnError(error)) {
          throw new AppError(
            500,
            'Kolom email belum tersedia di database Supabase. Jalankan migrasi SQL database/migrations/20261215_add_user_email_otp.sql terlebih dahulu.',
            'SCHEMA_MIGRATION_REQUIRED',
          );
        }
        throw mapSupabaseError(error, 'Gagal menyimpan profil pengguna.');
      }
      const settings = await getPrimarySettings(user.id);
      return buildSettingsBundle(data, settings).profil;
    },

    async updateChannels(kanalAktif) {
      const cleaned = [...kanalAktif];
      activeChannels = cleaned;

      const user = await getPrimaryUser();
      const current = await getPrimarySettings(user.id);
      const { data, error } = await supabase
        .from('store_settings')
        .update({ kanal_aktif: cleaned })
        .eq('id', current.id)
        .select('kanal_aktif')
        .single();

      if (error) {
        if (isMissingColumnError(error)) {
          throw new AppError(
            500,
            'Kolom kanal_aktif belum tersedia di database Supabase. Jalankan migrasi SQL database/migrations/20261216_dynamic_sales_channels.sql terlebih dahulu.',
            'SCHEMA_MIGRATION_REQUIRED',
          );
        }
        throw mapSupabaseError(error, 'Gagal menyimpan daftar kanal penjualan aktif.');
      }
      return Array.isArray(data?.kanal_aktif) && data.kanal_aktif.length > 0
        ? [...data.kanal_aktif]
        : cleaned;
    },

    async updateSettings(updates) {
      const user = await getPrimaryUser();
      const current = await getPrimarySettings(user.id);
      const patch = { ...updates };
      // Hindari memicu trigger resync_all_stock_notifications jika batas_stok_menipis tidak berubah
      if (
        patch.batas_stok_menipis !== undefined &&
        patch.batas_stok_menipis === current.batas_stok_menipis
      ) {
        delete patch.batas_stok_menipis;
      }
      if (Object.keys(patch).length === 0) {
        return buildSettingsBundle(user, current).pengaturan;
      }
      const { data, error } = await supabase
        .from('store_settings')
        .update(patch)
        .eq('id', current.id)
        .select('*')
        .single();
      if (error) throw mapSupabaseError(error, 'Gagal menyimpan pengaturan toko.');
      return buildSettingsBundle(user, data).pengaturan;
    },

    // --- CATEGORIES & PRODUCTS ---
    async listCategories() {
      const { data, error } = await supabase
        .from('categories')
        .select('id, nama_kategori')
        .order('id', { ascending: true });

      if (error) {
        throw mapSupabaseError(error, 'Gagal mengambil daftar kategori.');
      }
      return data || [];
    },

    async listProducts(query) {
      const [threshold, res] = await Promise.all([
        getLowStockThreshold(),
        supabase.from('products').select(PRODUCT_SELECT_FIELDS),
      ]);

      if (res.error) {
        throw mapSupabaseError(res.error, 'Gagal mengambil daftar produk.');
      }

      const enriched = (res.data || []).map((row) => normalizeJoinedRow(row, threshold));
      return applyProductQuery(enriched, query);
    },

    async getProductById(id) {
      const [threshold, res] = await Promise.all([
        getLowStockThreshold(),
        supabase.from('products').select(PRODUCT_SELECT_FIELDS).eq('id', id).maybeSingle(),
      ]);

      if (res.error) {
        throw mapSupabaseError(res.error, 'Gagal mengambil detail produk.');
      }
      if (!res.data) {
        throw new AppError(404, `Produk dengan ID ${id} tidak ditemukan.`, 'PRODUCT_NOT_FOUND');
      }
      return normalizeJoinedRow(res.data, threshold);
    },

    async createProduct(payload) {
      const [threshold, res] = await Promise.all([
        getLowStockThreshold(),
        supabase.from('products').insert(payload).select(PRODUCT_SELECT_FIELDS).single(),
      ]);

      if (res.error) {
        throw mapSupabaseError(res.error, 'Gagal menambahkan produk.');
      }

      const created = normalizeJoinedRow(res.data, threshold);
      if (created.stok_pcs > 0) {
        const user = await getPrimaryUser();
        await supabase.from('stock_mutations').insert({
          product_id: created.id,
          user_id: user.id,
          jenis: 'MASUK',
          jumlah: created.stok_pcs,
          kanal: 'Stok baru',
          catatan: 'Stok awal produk baru',
        });
      }
      return created;
    },

    async updateProduct(id, updates) {
      const [threshold, res] = await Promise.all([
        getLowStockThreshold(),
        supabase
          .from('products')
          .update(updates)
          .eq('id', id)
          .select(PRODUCT_SELECT_FIELDS)
          .maybeSingle(),
      ]);

      if (res.error) {
        throw mapSupabaseError(res.error, 'Gagal memperbarui produk.');
      }
      if (!res.data) {
        throw new AppError(404, `Produk dengan ID ${id} tidak ditemukan.`, 'PRODUCT_NOT_FOUND');
      }
      return normalizeJoinedRow(res.data, threshold);
    },

    async deleteProduct(id) {
      const { data, error } = await supabase
        .from('products')
        .delete()
        .eq('id', id)
        .select('id, nama_produk')
        .maybeSingle();

      if (error) {
        throw mapSupabaseError(error, 'Gagal menghapus produk.');
      }
      if (!data) {
        throw new AppError(404, `Produk dengan ID ${id} tidak ditemukan.`, 'PRODUCT_NOT_FOUND');
      }
      return data;
    },

    // --- STOCK MUTATIONS (ATOMIC RPC) ---
    async listMutations(query = {}) {
      let qb = supabase
        .from('stock_mutations')
        .select(
          'id, product_id, jenis, jumlah, kanal, catatan, waktu_transaksi, products(nama_produk, warna, ukuran, categories(nama_kategori))',
        )
        .order('waktu_transaksi', { ascending: false })
        .limit(500);

      if (query.jenis && String(query.jenis).toUpperCase() !== 'SEMUA') {
        qb = qb.eq('jenis', String(query.jenis).toUpperCase());
      }
      if (query.kanal && String(query.kanal).toLowerCase() !== 'semua') {
        qb = qb.eq('kanal', String(query.kanal).trim());
      }
      if (query.product_id) {
        qb = qb.eq('product_id', Number.parseInt(String(query.product_id), 10));
      }

      const { data, error } = await qb;
      if (error) throw mapSupabaseError(error, 'Gagal mengambil riwayat mutasi stok.');

      const search = typeof query.search === 'string' ? query.search.trim().toLowerCase() : '';
      const mapped = (data || [])
        .map((row) => ({
          id: row.id,
          product_id: row.product_id,
          nama_produk: row.products?.nama_produk || 'Produk',
          nama_kategori: row.products?.categories?.nama_kategori || '',
          warna: row.products?.warna || '-',
          ukuran: row.products?.ukuran || 'Semua Ukuran',
          jenis: row.jenis,
          jumlah: row.jumlah,
          kanal: row.kanal,
          catatan: row.catatan,
          waktu_transaksi: row.waktu_transaksi,
        }))
        .filter((m) => {
          if (!search) return true;
          return `${m.nama_produk} ${m.nama_kategori} ${m.warna} ${m.kanal}`
            .toLowerCase()
            .includes(search);
        });

      const limit = query.limit
        ? Math.min(Math.max(Number.parseInt(String(query.limit), 10) || 50, 1), 500)
        : 50;
      const page = query.page ? Math.max(Number.parseInt(String(query.page), 10) || 1, 1) : 1;
      const start = (page - 1) * limit;

      return {
        items: mapped.slice(start, start + limit),
        meta: {
          total: mapped.length,
          page,
          limit,
          total_pages: Math.max(Math.ceil(mapped.length / limit), 1),
        },
      };
    },

    async recordSale({ product_id, jumlah, kanal, catatan = null, waktu_transaksi = null }) {
      const user = await getPrimaryUser();
      const rpcArgs = {
        p_product_id: product_id,
        p_user_id: user.id,
        p_jumlah: jumlah,
        p_kanal: kanal,
      };
      if (waktu_transaksi) rpcArgs.p_waktu = waktu_transaksi;

      const { data, error } = await supabase.rpc('record_stock_sale', rpcArgs);
      if (error) throw mapSupabaseError(error, 'Gagal mencatat penjualan.');

      const row = Array.isArray(data) ? data[0] : data;
      if (catatan && row?.mutation_id) {
        await supabase.from('stock_mutations').update({ catatan }).eq('id', row.mutation_id);
      }

      const [updatedProduct, mutRes] = await Promise.all([
        this.getProductById(product_id),
        supabase
          .from('stock_mutations')
          .select('id, product_id, jenis, jumlah, kanal, catatan, waktu_transaksi')
          .eq('id', row.mutation_id)
          .single(),
      ]);

      return {
        mutation: {
          ...(mutRes.data || {
            id: row.mutation_id,
            product_id,
            jenis: 'KELUAR',
            jumlah,
            kanal,
            catatan,
            waktu_transaksi: waktu_transaksi || new Date().toISOString(),
          }),
          nama_produk: updatedProduct.nama_produk,
          nama_kategori: updatedProduct.nama_kategori,
          warna: updatedProduct.warna,
          ukuran: updatedProduct.ukuran,
        },
        product: updatedProduct,
      };
    },

    async recordRestock({ product_id, jumlah, kanal = 'Stok baru', catatan = null }) {
      const user = await getPrimaryUser();
      const { data, error } = await supabase.rpc('record_stock_in', {
        p_product_id: product_id,
        p_user_id: user.id,
        p_jumlah: jumlah,
        p_kanal: kanal,
        p_catatan: catatan,
      });
      if (error) throw mapSupabaseError(error, 'Gagal mencatat penambahan stok masuk.');

      const row = Array.isArray(data) ? data[0] : data;
      const [updatedProduct, mutRes] = await Promise.all([
        this.getProductById(product_id),
        supabase
          .from('stock_mutations')
          .select('id, product_id, jenis, jumlah, kanal, catatan, waktu_transaksi')
          .eq('id', row.mutation_id)
          .single(),
      ]);

      return {
        mutation: {
          ...(mutRes.data || {
            id: row.mutation_id,
            product_id,
            jenis: 'MASUK',
            jumlah,
            kanal,
            catatan,
            waktu_transaksi: new Date().toISOString(),
          }),
          nama_produk: updatedProduct.nama_produk,
          nama_kategori: updatedProduct.nama_kategori,
          warna: updatedProduct.warna,
          ukuran: updatedProduct.ukuran,
        },
        product: updatedProduct,
      };
    },

    async getMutationById(id) {
      const { data, error } = await supabase
        .from('stock_mutations')
        .select(
          'id, product_id, jenis, jumlah, kanal, catatan, waktu_transaksi, products(nama_produk, warna, ukuran, categories(nama_kategori))',
        )
        .eq('id', id)
        .maybeSingle();

      if (error) throw mapSupabaseError(error, 'Gagal mengambil detail transaksi.');
      if (!data) {
        throw new AppError(404, 'Transaksi tidak ditemukan. Mungkin sudah dihapus.', 'MUTATION_NOT_FOUND');
      }

      return {
        id: data.id,
        product_id: data.product_id,
        nama_produk: data.products?.nama_produk || 'Produk',
        nama_kategori: data.products?.categories?.nama_kategori || '',
        warna: data.products?.warna || '-',
        ukuran: data.products?.ukuran || 'Semua Ukuran',
        jenis: data.jenis,
        jumlah: data.jumlah,
        kanal: data.kanal,
        catatan: data.catatan,
        waktu_transaksi: data.waktu_transaksi,
      };
    },

    async updateMutation(id, { product_id, jumlah, kanal, catatan = null, waktu_transaksi = null }) {
      const { data: existing, error: fetchErr } = await supabase
        .from('stock_mutations')
        .select('id, product_id, jenis, jumlah, kanal, catatan, waktu_transaksi')
        .eq('id', id)
        .maybeSingle();

      if (fetchErr) throw mapSupabaseError(fetchErr, 'Gagal membaca data transaksi.');
      if (!existing) {
        throw new AppError(404, 'Transaksi tidak ditemukan. Mungkin sudah dihapus.', 'MUTATION_NOT_FOUND');
      }
      if (existing.jenis !== 'KELUAR') {
        throw new AppError(
          400,
          'Hanya transaksi penjualan yang dapat diperbarui melalui endpoint ini.',
          'VALIDATION_ERROR',
        );
      }

      let nextTime = existing.waktu_transaksi;
      if (waktu_transaksi) {
        const parsed = new Date(waktu_transaksi);
        if (Number.isNaN(parsed.getTime())) {
          throw new AppError(400, 'Format waktu transaksi tidak valid.', 'VALIDATION_ERROR');
        }
        nextTime = parsed.toISOString();
      }

      const mutationPatch = {
        product_id,
        jumlah,
        kanal,
        catatan: catatan ?? existing.catatan,
        waktu_transaksi: nextTime,
      };

      if (product_id === existing.product_id) {
        const { data: prod, error: prodErr } = await supabase
          .from('products')
          .select('id, stok_pcs')
          .eq('id', product_id)
          .maybeSingle();
        if (prodErr) throw mapSupabaseError(prodErr, 'Gagal memeriksa stok produk.');
        if (!prod) {
          throw new AppError(404, `Produk dengan ID ${product_id} tidak ditemukan.`, 'PRODUCT_NOT_FOUND');
        }

        const delta = jumlah - existing.jumlah;
        const nextStock = prod.stok_pcs - delta;
        if (nextStock < 0) {
          throw new AppError(
            409,
            `Stok tidak mencukupi. Stok tersedia termasuk transaksi ini: ${prod.stok_pcs + existing.jumlah} pcs.`,
            'INSUFFICIENT_STOCK',
          );
        }

        if (delta !== 0) {
          const { error: stockErr } = await supabase
            .from('products')
            .update({ stok_pcs: nextStock })
            .eq('id', prod.id);
          if (stockErr) throw mapSupabaseError(stockErr, 'Gagal menyesuaikan stok produk.');
        }

        const { error: mutErr } = await supabase
          .from('stock_mutations')
          .update(mutationPatch)
          .eq('id', id);

        if (mutErr) {
          if (delta !== 0) {
            await supabase.from('products').update({ stok_pcs: prod.stok_pcs }).eq('id', prod.id);
          }
          throw mapSupabaseError(mutErr, 'Gagal memperbarui data transaksi.');
        }

        const [updatedMutation, updatedProduct] = await Promise.all([
          this.getMutationById(id),
          this.getProductById(product_id),
        ]);
        return {
          mutation: updatedMutation,
          product: updatedProduct,
          affected_products: [updatedProduct],
        };
      }

      // Produk transaksi diganti: potong stok produk baru & kembalikan stok produk lama
      const [newProdRes, oldProdRes] = await Promise.all([
        supabase.from('products').select('id, stok_pcs').eq('id', product_id).maybeSingle(),
        supabase.from('products').select('id, stok_pcs').eq('id', existing.product_id).maybeSingle(),
      ]);
      if (newProdRes.error) throw mapSupabaseError(newProdRes.error, 'Gagal memeriksa produk tujuan.');
      if (oldProdRes.error) throw mapSupabaseError(oldProdRes.error, 'Gagal memeriksa produk sebelumnya.');
      if (!newProdRes.data) {
        throw new AppError(404, `Produk dengan ID ${product_id} tidak ditemukan.`, 'PRODUCT_NOT_FOUND');
      }

      const newProd = newProdRes.data;
      const oldProd = oldProdRes.data;
      if (newProd.stok_pcs < jumlah) {
        throw new AppError(
          409,
          `Stok tidak mencukupi. Sisa stok saat ini: ${newProd.stok_pcs} pcs.`,
          'INSUFFICIENT_STOCK',
        );
      }

      const { error: deductErr } = await supabase
        .from('products')
        .update({ stok_pcs: newProd.stok_pcs - jumlah })
        .eq('id', newProd.id);
      if (deductErr) throw mapSupabaseError(deductErr, 'Gagal memperbarui stok produk baru.');

      if (oldProd) {
        const { error: restoreErr } = await supabase
          .from('products')
          .update({ stok_pcs: oldProd.stok_pcs + existing.jumlah })
          .eq('id', oldProd.id);
        if (restoreErr) {
          await supabase.from('products').update({ stok_pcs: newProd.stok_pcs }).eq('id', newProd.id);
          throw mapSupabaseError(restoreErr, 'Gagal mengembalikan stok produk sebelumnya.');
        }
      }

      const { error: mutErr } = await supabase
        .from('stock_mutations')
        .update(mutationPatch)
        .eq('id', id);

      if (mutErr) {
        await supabase.from('products').update({ stok_pcs: newProd.stok_pcs }).eq('id', newProd.id);
        if (oldProd) {
          await supabase.from('products').update({ stok_pcs: oldProd.stok_pcs }).eq('id', oldProd.id);
        }
        throw mapSupabaseError(mutErr, 'Gagal memperbarui data transaksi.');
      }

      const [updatedMutation, updatedNewProd, updatedOldProd] = await Promise.all([
        this.getMutationById(id),
        this.getProductById(newProd.id),
        oldProd ? this.getProductById(oldProd.id) : Promise.resolve(null),
      ]);

      return {
        mutation: updatedMutation,
        product: updatedNewProd,
        affected_products: [updatedNewProd, ...(updatedOldProd ? [updatedOldProd] : [])],
      };
    },

    async deleteMutation(id) {
      const { data: existing, error: fetchErr } = await supabase
        .from('stock_mutations')
        .select('id, product_id, jenis, jumlah, kanal, catatan, waktu_transaksi')
        .eq('id', id)
        .maybeSingle();

      if (fetchErr) throw mapSupabaseError(fetchErr, 'Gagal membaca data transaksi.');
      if (!existing) {
        throw new AppError(404, 'Transaksi tidak ditemukan. Mungkin sudah dihapus.', 'MUTATION_NOT_FOUND');
      }

      const { data: prod, error: prodErr } = await supabase
        .from('products')
        .select('id, stok_pcs')
        .eq('id', existing.product_id)
        .maybeSingle();
      if (prodErr) throw mapSupabaseError(prodErr, 'Gagal memeriksa produk terkait transaksi.');

      let nextStock = null;
      if (prod) {
        if (existing.jenis === 'KELUAR') {
          nextStock = prod.stok_pcs + existing.jumlah;
        } else {
          if (prod.stok_pcs < existing.jumlah) {
            throw new AppError(
              409,
              `Stok saat ini (${prod.stok_pcs} pcs) kurang dari jumlah mutasi masuk (${existing.jumlah} pcs) sehingga transaksi tidak dapat dibatalkan.`,
              'INSUFFICIENT_STOCK',
            );
          }
          nextStock = prod.stok_pcs - existing.jumlah;
        }
      }

      // Hapus baris transaksi terlebih dahulu agar klik ganda tidak mengembalikan stok dua kali
      const { data: deletedRow, error: delErr } = await supabase
        .from('stock_mutations')
        .delete()
        .eq('id', id)
        .select('id')
        .maybeSingle();

      if (delErr) throw mapSupabaseError(delErr, 'Gagal menghapus transaksi.');
      if (!deletedRow) {
        throw new AppError(404, 'Transaksi tidak ditemukan. Mungkin sudah dihapus.', 'MUTATION_NOT_FOUND');
      }

      let updatedProduct = null;
      if (prod && nextStock !== null) {
        const { error: stockErr } = await supabase
          .from('products')
          .update({ stok_pcs: nextStock })
          .eq('id', prod.id);
        if (stockErr) throw mapSupabaseError(stockErr, 'Transaksi dihapus tetapi gagal mengembalikan stok.');
        updatedProduct = await this.getProductById(prod.id);
      }

      return {
        deleted: existing,
        product: updatedProduct,
      };
    },

    // --- NOTIFICATIONS ---
    async listNotifications() {
      const [batas, res] = await Promise.all([
        getLowStockThreshold(),
        supabase
          .from('stock_notifications')
          .select(
            'id, product_id, tipe_status, pesan, is_read, created_at, updated_at, products(nama_produk, warna, ukuran, stok_pcs, categories(nama_kategori))',
          )
          .order('updated_at', { ascending: false }),
      ]);

      if (res.error) throw mapSupabaseError(res.error, 'Gagal mengambil daftar notifikasi stok.');

      const items = (res.data || []).map((row) => ({
        id: row.id,
        product_id: row.product_id,
        tipe_status: row.tipe_status,
        pesan: row.pesan,
        is_read: row.is_read,
        created_at: row.created_at,
        updated_at: row.updated_at,
        nama_produk: row.products?.nama_produk || 'Produk',
        nama_kategori: row.products?.categories?.nama_kategori || '',
        warna: row.products?.warna || '-',
        ukuran: row.products?.ukuran || 'Semua Ukuran',
        stok_pcs: row.products?.stok_pcs ?? 0,
      }));

      return {
        items,
        meta: {
          total: items.length,
          unread_count: items.filter((i) => !i.is_read).length,
          batas_stok_menipis: batas,
        },
      };
    },

    async markNotificationRead(productId) {
      const { data, error } = await supabase
        .from('stock_notifications')
        .update({ is_read: true })
        .eq('product_id', productId)
        .select('*')
        .maybeSingle();

      if (error) throw mapSupabaseError(error, 'Gagal memperbarui status notifikasi.');
      if (!data) throw new AppError(404, 'Notifikasi produk tidak ditemukan.', 'NOTIFICATION_NOT_FOUND');
      return data;
    },

    async markAllNotificationsRead() {
      const { data, error } = await supabase
        .from('stock_notifications')
        .update({ is_read: true })
        .eq('is_read', false)
        .select('id');

      if (error) throw mapSupabaseError(error, 'Gagal menandai seluruh notifikasi.');
      return { updated_count: (data || []).length };
    },

    // --- ANALYTICS ---
    async getAnalyticsSummary(filters = {}) {
      const since30d = new Date(Date.now() - 30 * 86400000).toISOString();
      const [settingsRow, categories, prodRes, mutRes] = await Promise.all([
        getPrimarySettings(),
        this.listCategories(),
        supabase.from('products').select(PRODUCT_SELECT_FIELDS),
        supabase
          .from('stock_mutations')
          .select('id, product_id, jenis, jumlah, kanal, waktu_transaksi')
          .gte('waktu_transaksi', since30d),
      ]);

      if (prodRes.error) throw mapSupabaseError(prodRes.error, 'Gagal memuat analitik produk.');
      if (mutRes.error) throw mapSupabaseError(mutRes.error, 'Gagal memuat analitik mutasi.');

      const batas =
        typeof settingsRow?.batas_stok_menipis === 'number'
          ? settingsRow.batas_stok_menipis
          : DEFAULT_LOW_STOCK_THRESHOLD;
      const kanalAktifToko = resolveActiveChannels(settingsRow);

      const filterKategori = filters?.kategori ? String(filters.kategori).trim().toLowerCase() : null;
      const filterKanal = filters?.kanal ? String(filters.kanal).trim().toLowerCase() : null;
      const filterUkuran = filters?.ukuran ? String(filters.ukuran).trim().toLowerCase() : null;

      const allProds = (prodRes.data || []).map((r) => normalizeJoinedRow(r, batas));
      const prods = allProds.filter((p) => {
        if (filterKategori && String(p.nama_kategori || '').toLowerCase() !== filterKategori) return false;
        if (filterUkuran && String(p.ukuran || '').toLowerCase() !== filterUkuran) return false;
        return true;
      });
      const allowedProdIds = new Set(prods.map((p) => p.id));

      const muts = (mutRes.data || []).filter((m) => allowedProdIds.has(m.product_id));
      const nonSaleChannels = new Set(['stok baru', 'penyesuaian']);
      const salesOnly = muts.filter(
        (m) =>
          m.jenis === 'KELUAR' &&
          !nonSaleChannels.has(String(m.kanal || '').trim().toLowerCase()) &&
          (!filterKanal || String(m.kanal || '').toLowerCase() === filterKanal),
      );

      const nowMs = Date.now();
      const dayMs = 86400000;
      const sold7d = salesOnly
        .filter((m) => nowMs - new Date(m.waktu_transaksi).getTime() <= 7 * dayMs)
        .reduce((acc, m) => acc + m.jumlah, 0);
      const sold30d = salesOnly.reduce((acc, m) => acc + m.jumlah, 0);

      const trenHarian = [];
      for (let i = 6; i >= 0; i -= 1) {
        const key = new Date(nowMs - i * dayMs).toISOString().slice(0, 10);
        const unitTerjual = salesOnly
          .filter((m) => String(m.waktu_transaksi).slice(0, 10) === key)
          .reduce((acc, m) => acc + m.jumlah, 0);
        const unitMasuk = muts
          .filter((m) => m.jenis === 'MASUK' && String(m.waktu_transaksi).slice(0, 10) === key)
          .reduce((acc, m) => acc + m.jumlah, 0);
        trenHarian.push({ tanggal: key, unit_terjual: unitTerjual, unit_masuk: unitMasuk });
      }

      const catMap = new Map(categories.map((c) => [c.id, { ...c, unit_terjual: 0, total_stok_pcs: 0 }]));
      for (const p of prods) {
        const entry = catMap.get(p.category_id);
        if (entry) entry.total_stok_pcs += p.stok_pcs;
      }

      const prodSales = new Map();
      for (const m of salesOnly) {
        prodSales.set(m.product_id, (prodSales.get(m.product_id) || 0) + m.jumlah);
        const p = prods.find((x) => x.id === m.product_id);
        if (p && catMap.has(p.category_id)) {
          catMap.get(p.category_id).unit_terjual += m.jumlah;
        }
      }

      const rankingKategori = [...catMap.values()].sort(
        (a, b) => b.unit_terjual - a.unit_terjual || b.total_stok_pcs - a.total_stok_pcs,
      );
      const rankingProduk = prods
        .map((p) => ({
          product_id: p.id,
          nama_produk: p.nama_produk,
          nama_kategori: p.nama_kategori,
          warna: p.warna,
          ukuran: p.ukuran,
          unit_terjual: prodSales.get(p.id) || 0,
          stok_pcs: p.stok_pcs,
          status_stok: p.status_stok,
        }))
        .sort((a, b) => b.unit_terjual - a.unit_terjual || a.stok_pcs - b.stok_pcs)
        .slice(0, 10);

      const totalSalesUnits = sold30d || 1;
      const daftarKanal = [
        ...new Set([...kanalAktifToko, ...salesOnly.map((m) => m.kanal).filter(Boolean)]),
      ];
      const distribusiKanal = daftarKanal.map((k) => {
        const units = salesOnly
          .filter((m) => String(m.kanal || '').toLowerCase() === k.toLowerCase())
          .reduce((acc, m) => acc + m.jumlah, 0);
        return { kanal: k, unit_terjual: units, persentase: Math.round((units / totalSalesUnits) * 100) };
      });

      const distribusiUkuran = ['S', 'M', 'L', 'XL', 'Semua Ukuran'].map((uk) => {
        const sub = prods.filter((p) => p.ukuran === uk);
        const ids = new Set(sub.map((p) => p.id));
        const soldUk = salesOnly.filter((m) => ids.has(m.product_id)).reduce((acc, m) => acc + m.jumlah, 0);
        return {
          ukuran: uk,
          unit_terjual: soldUk,
          stok_pcs: sub.reduce((acc, p) => acc + p.stok_pcs, 0),
        };
      });

      const stokHabisCount = prods.filter((p) => p.stok_pcs === 0).length;
      const stokMenipisCount = prods.filter((p) => p.stok_pcs > 0 && p.stok_pcs <= batas).length;

      return {
        kpis: {
          total_produk: prods.length,
          total_stok_pcs: prods.reduce((acc, p) => acc + p.stok_pcs, 0),
          unit_terjual_7_hari: sold7d,
          unit_terjual_30_hari: sold30d,
          stok_habis_count: stokHabisCount,
          stok_menipis_count: stokMenipisCount,
          perlu_perhatian_count: stokHabisCount + stokMenipisCount,
          batas_stok_menipis: batas,
          kategori_terlaris: rankingKategori[0]?.nama_kategori || '-',
        },
        tren_harian: trenHarian,
        ranking_kategori: rankingKategori,
        ranking_produk: rankingProduk,
        distribusi_kanal: distribusiKanal,
        distribusi_ukuran: distribusiUkuran,
      };
    },

    // --- RESTOCK FORECASTS & WEEKLY NARRATIVE CACHE ---
    async getRestockRecommendations() {
      const [batas, fcRes, prodRes] = await Promise.all([
        getLowStockThreshold(),
        supabase
          .from('restock_forecasts')
          .select(
            'id, product_id, prediksi_7_hari, saran_tambah_pcs, prioritas, mae, rmse, generated_at, products(id, category_id, nama_produk, warna, ukuran, stok_pcs, categories(nama_kategori))',
          ),
        supabase.from('products').select(PRODUCT_SELECT_FIELDS),
      ]);

      if (fcRes.error) throw mapSupabaseError(fcRes.error, 'Gagal memuat prediksi restock.');
      if (prodRes.error) throw mapSupabaseError(prodRes.error, 'Gagal memuat katalog produk.');

      const prioRank = { Kritis: 0, Tinggi: 1, Sedang: 2 };
      if (Array.isArray(fcRes.data) && fcRes.data.length > 0) {
        return fcRes.data
          .filter((r) => r.products)
          .map((r) => ({
            product_id: r.product_id,
            nama_produk: r.products.nama_produk,
            category_id: r.products.category_id,
            nama_kategori: r.products.categories?.nama_kategori || '',
            warna: r.products.warna,
            ukuran: r.products.ukuran,
            stok_pcs: r.products.stok_pcs,
            status_stok: computeStockStatus(r.products.stok_pcs, batas),
            prediksi_7_hari: r.prediksi_7_hari,
            saran_tambah_pcs: r.saran_tambah_pcs,
            prioritas: r.prioritas,
            mae: r.mae !== null ? Number(r.mae) : 1.122,
            rmse: r.rmse !== null ? Number(r.rmse) : 1.629,
          }))
          .sort(
            (a, b) =>
              prioRank[a.prioritas] - prioRank[b.prioritas] ||
              b.saran_tambah_pcs - a.saran_tambah_pcs ||
              a.stok_pcs - b.stok_pcs,
          );
      }

      // Fallback deterministik bila tabel restock_forecasts belum di-seed
      const prods = (prodRes.data || []).map((r) => normalizeJoinedRow(r, batas));
      return prods
        .map((p) => {
          const pred = p.stok_pcs === 0 ? 5 : p.stok_pcs <= batas ? 4 : 2;
          const saran = Math.max(0, Math.max(pred, batas + 1) - p.stok_pcs);
          const prioritas =
            p.stok_pcs === 0 ? 'Kritis' : p.stok_pcs <= batas ? 'Tinggi' : 'Sedang';
          return {
            product_id: p.id,
            nama_produk: p.nama_produk,
            category_id: p.category_id,
            nama_kategori: p.nama_kategori,
            warna: p.warna,
            ukuran: p.ukuran,
            stok_pcs: p.stok_pcs,
            status_stok: p.status_stok,
            prediksi_7_hari: pred,
            saran_tambah_pcs: saran,
            prioritas,
            mae: 1.122,
            rmse: 1.629,
          };
        })
        .sort(
          (a, b) =>
            prioRank[a.prioritas] - prioRank[b.prioritas] ||
            b.saran_tambah_pcs - a.saran_tambah_pcs ||
            a.stok_pcs - b.stok_pcs,
        );
    },

    async getCachedWeeklyNarrative(periodeLabel) {
      const { data, error } = await supabase
        .from('ai_weekly_narratives')
        .select('*')
        .eq('periode_label', periodeLabel)
        .maybeSingle();

      if (error) return null;
      return data || null;
    },

    async saveWeeklyNarrative({ periode_label, narasi_poin, sumber }) {
      const cleanSumber = sumber === 'FALLBACK_RULE' ? 'FALLBACK_RULE' : 'LLM_PROPRIETARY';
      const { data, error } = await supabase
        .from('ai_weekly_narratives')
        .upsert(
          {
            periode_label,
            narasi_poin,
            sumber: cleanSumber,
            generated_at: new Date().toISOString(),
          },
          { onConflict: 'periode_label' },
        )
        .select('*')
        .single();

      if (error) throw mapSupabaseError(error, 'Gagal menyimpan cache narasi mingguan.');
      return data;
    },

    async uploadProductImage({ buffer, filename, mimetype }) {
      try {
        const ext = (filename?.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
        const objectPath = `products/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext || 'jpg'}`;
        let { error } = await supabase.storage.from(storageBucket).upload(objectPath, buffer, {
          contentType: mimetype || 'image/jpeg',
          upsert: false,
        });

        // Jika bucket belum dibuat di Supabase Storage, coba buat bucket publik lalu unggah ulang 1x
        if (error && /not\s+found|does\s+not\s+exist/i.test(String(error.message || ''))) {
          const { error: bucketErr } = await supabase.storage.createBucket(storageBucket, {
            public: true,
          });
          if (!bucketErr || /already\s+exists/i.test(String(bucketErr.message || ''))) {
            ({ error } = await supabase.storage.from(storageBucket).upload(objectPath, buffer, {
              contentType: mimetype || 'image/jpeg',
              upsert: false,
            }));
          }
        }

        if (error) {
          console.warn('[RoyalStore Storage] Gagal unggah foto ke Supabase Storage, memakai fallback data URI:', error.message);
          return null;
        }
        const { data } = supabase.storage.from(storageBucket).getPublicUrl(objectPath);
        return data?.publicUrl || null;
      } catch (err) {
        console.warn('[RoyalStore Storage] Exception unggah foto, memakai fallback data URI:', err?.message || err);
        return null;
      }
    },
  };
}

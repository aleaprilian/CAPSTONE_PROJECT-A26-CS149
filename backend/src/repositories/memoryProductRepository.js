import { hashOtpCode, hashPassword, verifyOtpHash, verifyPassword } from '../utils/authCrypto.js';
import { AppError } from '../utils/errors.js';
import { applyProductQuery, formatProductRecord } from '../utils/productQuery.js';
import { computeStockStatus, DEFAULT_LOW_STOCK_THRESHOLD } from '../utils/productValidation.js';

const INITIAL_CATEGORIES = [
  { id: 1, nama_kategori: 'Blouse' },
  { id: 2, nama_kategori: 'Cardigan' },
  { id: 3, nama_kategori: 'Kemeja' },
  { id: 4, nama_kategori: 'Dress' },
  { id: 5, nama_kategori: 'Rok' },
  { id: 6, nama_kategori: 'Celana' },
];

const INITIAL_PRODUCTS = [
  { category_id: 1, nama_produk: 'Blouse Peplum Kerah', warna: 'Krem', ukuran: 'M', stok_pcs: 2 },
  { category_id: 1, nama_produk: 'Blouse Satin Putih', warna: 'Putih', ukuran: 'L', stok_pcs: 7 },
  { category_id: 1, nama_produk: 'Blouse Lengan Balon', warna: 'Putih', ukuran: 'L', stok_pcs: 1 },
  { category_id: 3, nama_produk: 'Kemeja Flanel Oversize', warna: 'Merah Kotak', ukuran: 'L', stok_pcs: 1 },
  { category_id: 3, nama_produk: 'Kemeja Kotak-kotak', warna: 'Biru Tua', ukuran: 'M', stok_pcs: 8 },
  { category_id: 3, nama_produk: 'Kemeja Kotak-kotak', warna: 'Hitam', ukuran: 'XL', stok_pcs: 0 },
  { category_id: 4, nama_produk: 'Dress Floral Midi', warna: 'Putih Motif', ukuran: 'M', stok_pcs: 0 },
  { category_id: 4, nama_produk: 'Dress Polos Midi', warna: 'Hitam', ukuran: 'S', stok_pcs: 6 },
  { category_id: 2, nama_produk: 'Cardigan Rajut', warna: 'Abu-abu', ukuran: 'Semua Ukuran', stok_pcs: 0 },
  { category_id: 6, nama_produk: 'Celana Jeans Highwaist', warna: 'Biru Denim', ukuran: 'L', stok_pcs: 2 },
  { category_id: 5, nama_produk: 'Rok Plisket', warna: 'Cokelat Muda', ukuran: 'S', stok_pcs: 5 },
];

function buildInitialMutations(products) {
  const nowMs = Date.now();
  const sampleSales = [
    { productIndex: 0, jenis: 'KELUAR', jumlah: 3, kanal: 'WhatsApp', hoursAgo: 6 },
    { productIndex: 1, jenis: 'KELUAR', jumlah: 4, kanal: 'Toko Offline', hoursAgo: 18 },
    { productIndex: 3, jenis: 'KELUAR', jumlah: 3, kanal: 'Instagram', hoursAgo: 26 },
    { productIndex: 6, jenis: 'KELUAR', jumlah: 5, kanal: 'WhatsApp', hoursAgo: 40 },
    { productIndex: 8, jenis: 'KELUAR', jumlah: 4, kanal: 'Toko Offline', hoursAgo: 52 },
    { productIndex: 9, jenis: 'KELUAR', jumlah: 3, kanal: 'Instagram', hoursAgo: 74 },
    { productIndex: 10, jenis: 'MASUK', jumlah: 5, kanal: 'Stok baru', hoursAgo: 96 },
  ];

  let mutId = 1;
  const list = [];
  for (const s of sampleSales) {
    const prod = products[s.productIndex];
    if (!prod) continue;
    list.push({
      id: mutId++,
      product_id: prod.id,
      user_id: 1,
      jenis: s.jenis,
      jumlah: s.jumlah,
      kanal: s.kanal,
      catatan: null,
      waktu_transaksi: new Date(nowMs - s.hoursAgo * 3600 * 1000).toISOString(),
    });
  }
  return list;
}

/**
 * Repositori penuh in-memory (selaras 100% dengan constraint, trigger, & RPC PostgreSQL Supabase).
 */
export function createMemoryProductRepository(seedOverrides, authDefaults = {}) {
  const categories = INITIAL_CATEGORIES.map((c) => ({ ...c }));
  let nextId = 1;
  const now = new Date().toISOString();

  const adminUser = {
    id: 1,
    nama_lengkap: 'Egi',
    nama_pengguna: authDefaults.defaultUsername || 'egi_royalthrift',
    email: (authDefaults.defaultEmail || 'egi@royalstore.id').toLowerCase(),
    password_hash: hashPassword(authDefaults.defaultPassword || 'royalstore123'),
    reset_otp_hash: null,
    reset_otp_expires_at: null,
    nomor_whatsapp: '+62 852-7196-8290',
    foto_url: null,
    nama_toko: 'Royal Thrift Store',
    peran: 'Admin',
    kanal_aktif: ['Toko Offline', 'WhatsApp', 'Instagram'],
  };

  const storeSettings = {
    id: 1,
    user_id: 1,
    bahasa: 'id',
    tema: 'light',
    batas_stok_menipis: DEFAULT_LOW_STOCK_THRESHOLD,
    notifikasi_aplikasi: true,
    pengingat_mingguan: true,
    hari_pengingat: 'Senin',
    jam_pengingat: '08:00',
    updated_at: now,
  };

  const sourceProducts = seedOverrides ?? INITIAL_PRODUCTS;
  const products = sourceProducts.map((p) => ({
    id: nextId++,
    category_id: p.category_id,
    nama_produk: p.nama_produk,
    warna: p.warna,
    ukuran: p.ukuran,
    stok_pcs: p.stok_pcs,
    foto_url: p.foto_url ?? null,
    ai_detected_category: p.ai_detected_category ?? null,
    ai_detected_color: p.ai_detected_color ?? null,
    created_at: now,
    updated_at: now,
  }));

  const mutations = seedOverrides ? [] : buildInitialMutations(products);
  let nextMutationId = mutations.length + 1;

  // Map productId -> { tipe_status, pesan, is_read, created_at, updated_at }
  const notifications = new Map();
  // Map periode_label -> { id, periode_label, narasi_poin, sumber, generated_at }
  const weeklyNarratives = new Map();
  let nextNarrativeId = 1;

  function syncProductNotification(prod) {
    const batas = storeSettings.batas_stok_menipis;
    const ts = new Date().toISOString();
    if (prod.stok_pcs === 0) {
      const prev = notifications.get(prod.id);
      notifications.set(prod.id, {
        id: prev?.id ?? prod.id,
        product_id: prod.id,
        tipe_status: 'HABIS',
        pesan: `Ukuran ${prod.ukuran} · stok 0 pcs (habis)`,
        is_read: prev?.tipe_status === 'HABIS' ? prev.is_read : false,
        created_at: prev?.created_at ?? ts,
        updated_at: ts,
      });
    } else if (prod.stok_pcs <= batas) {
      const prev = notifications.get(prod.id);
      notifications.set(prod.id, {
        id: prev?.id ?? prod.id,
        product_id: prod.id,
        tipe_status: 'MENIPIS',
        pesan: `Ukuran ${prod.ukuran} · sisa ${prod.stok_pcs} pcs (menipis)`,
        is_read: prev?.tipe_status === 'MENIPIS' ? prev.is_read : false,
        created_at: prev?.created_at ?? ts,
        updated_at: ts,
      });
    } else {
      notifications.delete(prod.id);
    }
  }

  function resyncAllNotifications() {
    for (const p of products) {
      syncProductNotification(p);
    }
  }
  resyncAllNotifications();

  function getCategoryName(categoryId) {
    const found = categories.find((c) => c.id === categoryId);
    if (!found) {
      throw new AppError(400, `Kategori dengan ID ${categoryId} tidak ditemukan.`, 'INVALID_CATEGORY');
    }
    return found.nama_kategori;
  }

  function assertUniqueVariant(namaProduk, warna, ukuran, ignoreId = null) {
    const duplicate = products.find(
      (item) =>
        item.id !== ignoreId &&
        item.nama_produk.toLowerCase() === namaProduk.toLowerCase() &&
        item.warna.toLowerCase() === warna.toLowerCase() &&
        item.ukuran === ukuran,
    );
    if (duplicate) {
      const err = new AppError(
        409,
        `Produk "${namaProduk}" (${warna}, ukuran ${ukuran}) sudah terdaftar.`,
        'DUPLICATE_PRODUCT_VARIANT',
      );
      err.fieldErrors = { nama_produk: 'Produk dengan nama, warna, dan ukuran yang sama sudah ada.' };
      throw err;
    }
  }

  function enrichMutation(m) {
    const prod = products.find((p) => p.id === m.product_id);
    const catName = prod ? categories.find((c) => c.id === prod.category_id)?.nama_kategori || '' : '';
    return {
      id: m.id,
      product_id: m.product_id,
      nama_produk: prod?.nama_produk || 'Produk Terhapus',
      nama_kategori: catName,
      warna: prod?.warna || '-',
      ukuran: prod?.ukuran || 'Semua Ukuran',
      jenis: m.jenis,
      jumlah: m.jumlah,
      kanal: m.kanal,
      catatan: m.catatan,
      waktu_transaksi: m.waktu_transaksi,
    };
  }

  function formatSettingsResponse() {
    return {
      profil: {
        id: adminUser.id,
        namaLengkap: adminUser.nama_lengkap,
        nama_lengkap: adminUser.nama_lengkap,
        namaPengguna: adminUser.nama_pengguna,
        nama_pengguna: adminUser.nama_pengguna,
        email: adminUser.email,
        nomorWhatsapp: adminUser.nomor_whatsapp,
        fotoUrl: adminUser.foto_url,
        foto_url: adminUser.foto_url,
        peran: adminUser.peran,
      },
      toko: {
        namaToko: adminUser.nama_toko,
        nama_toko: adminUser.nama_toko,
        kanalAktif: [...adminUser.kanal_aktif],
        kanal_aktif: [...adminUser.kanal_aktif],
      },
      pengaturan: {
        bahasa: storeSettings.bahasa,
        tema: storeSettings.tema === 'dark' ? 'gelap' : 'terang',
        tema_kode: storeSettings.tema,
        batasMenipis: storeSettings.batas_stok_menipis,
        batas_stok_menipis: storeSettings.batas_stok_menipis,
        notifikasiAplikasi: storeSettings.notifikasi_aplikasi,
        notifikasi_aplikasi: storeSettings.notifikasi_aplikasi,
        pengingatRestock: storeSettings.pengingat_mingguan,
        pengingat_mingguan: storeSettings.pengingat_mingguan,
        hariPengingat: storeSettings.hari_pengingat,
        hari_pengingat: storeSettings.hari_pengingat,
        jamPengingat: storeSettings.jam_pengingat,
        jam_pengingat: storeSettings.jam_pengingat,
      },
    };
  }

  return {
    mode: 'memory',

    async checkHealth() {
      return { ok: true, mode: 'memory', total_products: products.length };
    },

    // --- AUTH & PROFILE ---
    async authenticateUser(identitas, kataSandi) {
      const cleanId = String(identitas || '').trim().toLowerCase();
      const validIds = [
        adminUser.nama_pengguna.toLowerCase(),
        adminUser.email.toLowerCase(),
        adminUser.nama_lengkap.toLowerCase(),
      ];
      if (!validIds.includes(cleanId) || !verifyPassword(kataSandi, adminUser.password_hash)) {
        throw new AppError(
          401,
          'Nama pengguna atau kata sandi salah. Periksa lalu coba lagi.',
          'INVALID_CREDENTIALS',
        );
      }
      return {
        id: adminUser.id,
        nama: adminUser.nama_lengkap,
        nama_pengguna: adminUser.nama_pengguna,
        peran: adminUser.peran,
        email: adminUser.email,
        foto_url: adminUser.foto_url,
      };
    },

    async requestPasswordReset(email, { otpCode = '482913', otpSecret, ttlMinutes = 5 } = {}) {
      const clean = String(email || '').trim().toLowerCase();
      if (clean !== adminUser.email.toLowerCase()) {
        throw new AppError(
          404,
          'Email tidak terdaftar sebagai akun admin Royal Thrift Store.',
          'EMAIL_NOT_FOUND',
        );
      }
      adminUser.reset_otp_hash = hashOtpCode(adminUser.email, otpCode, otpSecret);
      adminUser.reset_otp_expires_at = new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString();
      return {
        email: adminUser.email,
        nama: adminUser.nama_lengkap,
        expires_at: adminUser.reset_otp_expires_at,
      };
    },

    async clearPasswordResetOtp() {
      adminUser.reset_otp_hash = null;
      adminUser.reset_otp_expires_at = null;
    },

    async verifyResetCode(email, kode, { otpSecret } = {}) {
      const clean = String(email || '').trim().toLowerCase();
      const cleanCode = String(kode || '').trim();
      if (clean !== adminUser.email.toLowerCase()) {
        throw new AppError(
          400,
          'Kode verifikasi salah. Periksa kode di email Anda lalu coba lagi.',
          'INVALID_OTP',
        );
      }
      if (!adminUser.reset_otp_hash || !adminUser.reset_otp_expires_at) {
        throw new AppError(
          400,
          'Kode verifikasi tidak ditemukan atau sudah digunakan. Kirim ulang kode baru.',
          'OTP_EXPIRED',
        );
      }
      if (new Date(adminUser.reset_otp_expires_at).getTime() < Date.now()) {
        adminUser.reset_otp_hash = null;
        adminUser.reset_otp_expires_at = null;
        throw new AppError(
          400,
          'Kode verifikasi sudah kedaluwarsa. Silakan kirim ulang kode baru.',
          'OTP_EXPIRED',
        );
      }
      if (!verifyOtpHash(adminUser.email, cleanCode, adminUser.reset_otp_hash, otpSecret)) {
        throw new AppError(
          400,
          'Kode verifikasi salah. Periksa kode di email Anda lalu coba lagi.',
          'INVALID_OTP',
        );
      }
      return { email: adminUser.email };
    },

    async resetPasswordWithCode(email, kode, kataSandiBaru, { otpSecret } = {}) {
      await this.verifyResetCode(email, kode, { otpSecret });
      if (verifyPassword(kataSandiBaru, adminUser.password_hash)) {
        const err = new AppError(
          422,
          'Kata sandi baru harus berbeda dari kata sandi sebelumnya.',
          'SAME_PASSWORD',
        );
        err.fieldErrors = { kataSandiBaru: 'Kata sandi baru harus berbeda dari kata sandi sebelumnya.' };
        throw err;
      }
      adminUser.password_hash = hashPassword(kataSandiBaru);
      adminUser.reset_otp_hash = null;
      adminUser.reset_otp_expires_at = null;
      return { email: adminUser.email };
    },

    async changePassword(kataSandiSaatIni, kataSandiBaru) {
      if (!verifyPassword(kataSandiSaatIni, adminUser.password_hash)) {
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
      adminUser.password_hash = hashPassword(kataSandiBaru);
      return true;
    },

    // --- SETTINGS & PROFILE ---
    async getSettingsBundle() {
      return formatSettingsResponse();
    },

    async updateProfile({ nama_lengkap, nama_pengguna, email, foto_url }) {
      if (nama_lengkap !== undefined) adminUser.nama_lengkap = nama_lengkap;
      if (nama_pengguna !== undefined) adminUser.nama_pengguna = nama_pengguna;
      if (email !== undefined) {
        const normalizedEmail = String(email).trim().toLowerCase();
        if (adminUser.email.toLowerCase() !== normalizedEmail) {
          adminUser.reset_otp_hash = null;
          adminUser.reset_otp_expires_at = null;
        }
        adminUser.email = normalizedEmail;
      }
      if (foto_url !== undefined) adminUser.foto_url = foto_url;
      return formatSettingsResponse().profil;
    },

    async updateChannels(kanalAktif) {
      adminUser.kanal_aktif = [...kanalAktif];
      return [...adminUser.kanal_aktif];
    },

    async updateSettings(updates) {
      Object.assign(storeSettings, updates, { updated_at: new Date().toISOString() });
      if (updates.batas_stok_menipis !== undefined) {
        resyncAllNotifications();
      }
      return formatSettingsResponse().pengaturan;
    },

    // --- CATEGORIES & PRODUCTS ---
    async listCategories() {
      return categories.map((c) => ({ ...c }));
    },

    async listProducts(query) {
      const batas = storeSettings.batas_stok_menipis;
      const enriched = products.map((p) =>
        formatProductRecord(p, getCategoryName(p.category_id), batas),
      );
      return applyProductQuery(enriched, query);
    },

    async getProductById(id) {
      const found = products.find((p) => p.id === id);
      if (!found) {
        throw new AppError(404, `Produk dengan ID ${id} tidak ditemukan.`, 'PRODUCT_NOT_FOUND');
      }
      return formatProductRecord(found, getCategoryName(found.category_id), storeSettings.batas_stok_menipis);
    },

    async createProduct(payload) {
      const categoryName = getCategoryName(payload.category_id);
      assertUniqueVariant(payload.nama_produk, payload.warna, payload.ukuran);

      const timestamp = new Date().toISOString();
      const created = {
        id: nextId++,
        ...payload,
        created_at: timestamp,
        updated_at: timestamp,
      };
      products.push(created);
      syncProductNotification(created);

      if (created.stok_pcs > 0) {
        mutations.unshift({
          id: nextMutationId++,
          product_id: created.id,
          user_id: 1,
          jenis: 'MASUK',
          jumlah: created.stok_pcs,
          kanal: 'Stok baru',
          catatan: 'Stok awal produk baru',
          waktu_transaksi: timestamp,
        });
      }

      return formatProductRecord(created, categoryName, storeSettings.batas_stok_menipis);
    },

    async updateProduct(id, updates) {
      const index = products.findIndex((p) => p.id === id);
      if (index === -1) {
        throw new AppError(404, `Produk dengan ID ${id} tidak ditemukan.`, 'PRODUCT_NOT_FOUND');
      }

      const current = products[index];
      const next = {
        ...current,
        ...updates,
        updated_at: new Date().toISOString(),
      };

      const categoryName = getCategoryName(next.category_id);
      assertUniqueVariant(next.nama_produk, next.warna, next.ukuran, id);

      products[index] = next;
      syncProductNotification(next);
      return formatProductRecord(next, categoryName, storeSettings.batas_stok_menipis);
    },

    async deleteProduct(id) {
      const index = products.findIndex((p) => p.id === id);
      if (index === -1) {
        throw new AppError(404, `Produk dengan ID ${id} tidak ditemukan.`, 'PRODUCT_NOT_FOUND');
      }
      const [removed] = products.splice(index, 1);
      notifications.delete(removed.id);
      return { id: removed.id, nama_produk: removed.nama_produk };
    },

    // --- STOCK MUTATIONS (SALES & RESTOCK) ---
    async listMutations(query = {}) {
      const jenis = typeof query.jenis === 'string' ? query.jenis.trim().toUpperCase() : '';
      const kanal = typeof query.kanal === 'string' ? query.kanal.trim().toLowerCase() : '';
      const productId = query.product_id ? Number.parseInt(String(query.product_id), 10) : null;
      const search = typeof query.search === 'string' ? query.search.trim().toLowerCase() : '';

      const ordered = [...mutations]
        .sort((a, b) => new Date(b.waktu_transaksi) - new Date(a.waktu_transaksi) || b.id - a.id)
        .map(enrichMutation)
        .filter((m) => {
          if (jenis && jenis !== 'SEMUA' && m.jenis !== jenis) return false;
          if (kanal && kanal !== 'semua' && m.kanal.toLowerCase() !== kanal) return false;
          if (productId && m.product_id !== productId) return false;
          if (search) {
            const hay = `${m.nama_produk} ${m.nama_kategori} ${m.warna} ${m.kanal}`.toLowerCase();
            if (!hay.includes(search)) return false;
          }
          return true;
        });

      const limit = query.limit
        ? Math.min(Math.max(Number.parseInt(String(query.limit), 10) || 50, 1), 200)
        : 50;
      const page = query.page ? Math.max(Number.parseInt(String(query.page), 10) || 1, 1) : 1;
      const start = (page - 1) * limit;

      return {
        items: ordered.slice(start, start + limit),
        meta: {
          total: ordered.length,
          page,
          limit,
          total_pages: Math.max(Math.ceil(ordered.length / limit), 1),
        },
      };
    },

    async recordSale({ product_id, jumlah, kanal, catatan = null, waktu_transaksi = null }) {
      const prod = products.find((p) => p.id === product_id);
      if (!prod) {
        throw new AppError(404, `Produk dengan ID ${product_id} tidak ditemukan.`, 'PRODUCT_NOT_FOUND');
      }
      if (prod.stok_pcs === 0) {
        throw new AppError(
          409,
          'Stok habis (0 pcs). Penjualan tidak dapat disimpan untuk mencegah stok minus.',
          'OUT_OF_STOCK',
        );
      }
      if (prod.stok_pcs < jumlah) {
        throw new AppError(
          409,
          `Stok tidak mencukupi. Sisa stok saat ini: ${prod.stok_pcs} pcs.`,
          'INSUFFICIENT_STOCK',
        );
      }

      const ts = waktu_transaksi ? new Date(waktu_transaksi).toISOString() : new Date().toISOString();
      prod.stok_pcs -= jumlah;
      prod.updated_at = ts;
      syncProductNotification(prod);

      const mut = {
        id: nextMutationId++,
        product_id: prod.id,
        user_id: adminUser.id,
        jenis: 'KELUAR',
        jumlah,
        kanal,
        catatan,
        waktu_transaksi: ts,
      };
      mutations.unshift(mut);

      return {
        mutation: enrichMutation(mut),
        product: formatProductRecord(
          prod,
          getCategoryName(prod.category_id),
          storeSettings.batas_stok_menipis,
        ),
      };
    },

    async recordRestock({ product_id, jumlah, kanal = 'Stok baru', catatan = null }) {
      const prod = products.find((p) => p.id === product_id);
      if (!prod) {
        throw new AppError(404, `Produk dengan ID ${product_id} tidak ditemukan.`, 'PRODUCT_NOT_FOUND');
      }

      const ts = new Date().toISOString();
      prod.stok_pcs += jumlah;
      prod.updated_at = ts;
      syncProductNotification(prod);

      const mut = {
        id: nextMutationId++,
        product_id: prod.id,
        user_id: adminUser.id,
        jenis: 'MASUK',
        jumlah,
        kanal,
        catatan,
        waktu_transaksi: ts,
      };
      mutations.unshift(mut);

      return {
        mutation: enrichMutation(mut),
        product: formatProductRecord(
          prod,
          getCategoryName(prod.category_id),
          storeSettings.batas_stok_menipis,
        ),
      };
    },

    async getMutationById(id) {
      const found = mutations.find((m) => m.id === id);
      if (!found) {
        throw new AppError(404, 'Transaksi tidak ditemukan. Mungkin sudah dihapus.', 'MUTATION_NOT_FOUND');
      }
      return enrichMutation(found);
    },

    async updateMutation(id, { product_id, jumlah, kanal, catatan = null, waktu_transaksi = null }) {
      const existing = mutations.find((m) => m.id === id);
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

      const nowTs = new Date().toISOString();
      const affected = [];

      if (product_id === existing.product_id) {
        const prod = products.find((p) => p.id === product_id);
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
        prod.stok_pcs = nextStock;
        prod.updated_at = nowTs;
        syncProductNotification(prod);
        affected.push(
          formatProductRecord(prod, getCategoryName(prod.category_id), storeSettings.batas_stok_menipis),
        );
      } else {
        const newProd = products.find((p) => p.id === product_id);
        const oldProd = products.find((p) => p.id === existing.product_id);
        if (!newProd) {
          throw new AppError(404, `Produk dengan ID ${product_id} tidak ditemukan.`, 'PRODUCT_NOT_FOUND');
        }
        if (newProd.stok_pcs < jumlah) {
          throw new AppError(
            409,
            `Stok tidak mencukupi. Sisa stok saat ini: ${newProd.stok_pcs} pcs.`,
            'INSUFFICIENT_STOCK',
          );
        }
        newProd.stok_pcs -= jumlah;
        newProd.updated_at = nowTs;
        syncProductNotification(newProd);
        affected.push(
          formatProductRecord(
            newProd,
            getCategoryName(newProd.category_id),
            storeSettings.batas_stok_menipis,
          ),
        );

        if (oldProd) {
          oldProd.stok_pcs += existing.jumlah;
          oldProd.updated_at = nowTs;
          syncProductNotification(oldProd);
          affected.push(
            formatProductRecord(
              oldProd,
              getCategoryName(oldProd.category_id),
              storeSettings.batas_stok_menipis,
            ),
          );
        }
      }

      existing.product_id = product_id;
      existing.jumlah = jumlah;
      existing.kanal = kanal;
      existing.catatan = catatan ?? existing.catatan;
      existing.waktu_transaksi = nextTime;

      return {
        mutation: enrichMutation(existing),
        product: affected[0] || null,
        affected_products: affected,
      };
    },

    async deleteMutation(id) {
      const idx = mutations.findIndex((m) => m.id === id);
      if (idx === -1) {
        throw new AppError(404, 'Transaksi tidak ditemukan. Mungkin sudah dihapus.', 'MUTATION_NOT_FOUND');
      }
      const existing = mutations[idx];
      const prod = products.find((p) => p.id === existing.product_id);
      let updatedProduct = null;

      if (prod) {
        if (existing.jenis === 'KELUAR') {
          prod.stok_pcs += existing.jumlah;
        } else {
          if (prod.stok_pcs < existing.jumlah) {
            throw new AppError(
              409,
              `Stok saat ini (${prod.stok_pcs} pcs) kurang dari jumlah mutasi masuk (${existing.jumlah} pcs) sehingga transaksi tidak dapat dibatalkan.`,
              'INSUFFICIENT_STOCK',
            );
          }
          prod.stok_pcs -= existing.jumlah;
        }
        prod.updated_at = new Date().toISOString();
        syncProductNotification(prod);
        updatedProduct = formatProductRecord(
          prod,
          getCategoryName(prod.category_id),
          storeSettings.batas_stok_menipis,
        );
      }

      mutations.splice(idx, 1);
      return {
        deleted: enrichMutation(existing),
        product: updatedProduct,
      };
    },

    // --- NOTIFICATIONS ---
    async listNotifications() {
      const items = [...notifications.values()]
        .map((n) => {
          const prod = products.find((p) => p.id === n.product_id);
          if (!prod) return null;
          return {
            ...n,
            nama_produk: prod.nama_produk,
            nama_kategori: getCategoryName(prod.category_id),
            warna: prod.warna,
            ukuran: prod.ukuran,
            stok_pcs: prod.stok_pcs,
          };
        })
        .filter(Boolean)
        .sort((a, b) => {
          if (a.tipe_status !== b.tipe_status) return a.tipe_status === 'HABIS' ? -1 : 1;
          return a.stok_pcs - b.stok_pcs;
        });

      return {
        items,
        meta: {
          total: items.length,
          unread_count: items.filter((i) => !i.is_read).length,
          batas_stok_menipis: storeSettings.batas_stok_menipis,
        },
      };
    },

    async markNotificationRead(productId) {
      const existing = notifications.get(productId);
      if (!existing) {
        throw new AppError(404, 'Notifikasi produk tidak ditemukan.', 'NOTIFICATION_NOT_FOUND');
      }
      existing.is_read = true;
      existing.updated_at = new Date().toISOString();
      return { ...existing };
    },

    async markAllNotificationsRead() {
      const ts = new Date().toISOString();
      let count = 0;
      for (const n of notifications.values()) {
        if (!n.is_read) {
          n.is_read = true;
          n.updated_at = ts;
          count += 1;
        }
      }
      return { updated_count: count };
    },

    // --- ANALYTICS (UNIT-BASED, NON-FINANCIAL) ---
    async getAnalyticsSummary(filters = {}) {
      const batas = storeSettings.batas_stok_menipis;
      const nowMs = Date.now();
      const dayMs = 86400000;
      const filterKategori = filters?.kategori ? String(filters.kategori).trim().toLowerCase() : null;
      const filterKanal = filters?.kanal ? String(filters.kanal).trim().toLowerCase() : null;
      const filterUkuran = filters?.ukuran ? String(filters.ukuran).trim().toLowerCase() : null;

      const filteredProducts = products.filter((p) => {
        if (filterKategori && getCategoryName(p.category_id).toLowerCase() !== filterKategori) return false;
        if (filterUkuran && String(p.ukuran || '').toLowerCase() !== filterUkuran) return false;
        return true;
      });
      const allowedProdIds = new Set(filteredProducts.map((p) => p.id));

      const filteredMutations = mutations.filter((m) => allowedProdIds.has(m.product_id));
      const nonSaleChannels = new Set(['stok baru', 'penyesuaian']);
      const salesOnly = filteredMutations.filter(
        (m) =>
          m.jenis === 'KELUAR' &&
          !nonSaleChannels.has(String(m.kanal || '').trim().toLowerCase()) &&
          (!filterKanal || String(m.kanal || '').toLowerCase() === filterKanal),
      );

      const sold7d = salesOnly
        .filter((m) => nowMs - new Date(m.waktu_transaksi).getTime() <= 7 * dayMs)
        .reduce((acc, m) => acc + m.jumlah, 0);
      const sold30d = salesOnly
        .filter((m) => nowMs - new Date(m.waktu_transaksi).getTime() <= 30 * dayMs)
        .reduce((acc, m) => acc + m.jumlah, 0);

      // Tren harian 7 hari terakhir
      const trenHarian = [];
      for (let i = 6; i >= 0; i -= 1) {
        const d = new Date(nowMs - i * dayMs);
        const key = d.toISOString().slice(0, 10);
        const unitTerjual = salesOnly
          .filter((m) => m.waktu_transaksi.slice(0, 10) === key)
          .reduce((acc, m) => acc + m.jumlah, 0);
        const unitMasuk = filteredMutations
          .filter((m) => m.jenis === 'MASUK' && m.waktu_transaksi.slice(0, 10) === key)
          .reduce((acc, m) => acc + m.jumlah, 0);
        trenHarian.push({ tanggal: key, unit_terjual: unitTerjual, unit_masuk: unitMasuk });
      }

      // Ranking kategori terlaris
      const catSalesMap = new Map(categories.map((c) => [c.id, { ...c, unit_terjual: 0, total_stok_pcs: 0 }]));
      for (const p of filteredProducts) {
        const entry = catSalesMap.get(p.category_id);
        if (entry) entry.total_stok_pcs += p.stok_pcs;
      }
      const prodSalesMap = new Map();
      for (const m of salesOnly) {
        prodSalesMap.set(m.product_id, (prodSalesMap.get(m.product_id) || 0) + m.jumlah);
        const prod = filteredProducts.find((p) => p.id === m.product_id);
        if (prod && catSalesMap.has(prod.category_id)) {
          catSalesMap.get(prod.category_id).unit_terjual += m.jumlah;
        }
      }

      const rankingKategori = [...catSalesMap.values()].sort(
        (a, b) => b.unit_terjual - a.unit_terjual || b.total_stok_pcs - a.total_stok_pcs,
      );

      const rankingProduk = filteredProducts
        .map((p) => ({
          product_id: p.id,
          nama_produk: p.nama_produk,
          nama_kategori: getCategoryName(p.category_id),
          warna: p.warna,
          ukuran: p.ukuran,
          unit_terjual: prodSalesMap.get(p.id) || 0,
          stok_pcs: p.stok_pcs,
          status_stok: computeStockStatus(p.stok_pcs, batas),
        }))
        .sort((a, b) => b.unit_terjual - a.unit_terjual || a.stok_pcs - b.stok_pcs)
        .slice(0, 10);

      const totalSalesUnits = salesOnly.reduce((acc, m) => acc + m.jumlah, 0) || 1;
      const daftarKanal = [
        ...new Set([...adminUser.kanal_aktif, ...salesOnly.map((m) => m.kanal).filter(Boolean)]),
      ];
      const distribusiKanal = daftarKanal.map((k) => {
        const units = salesOnly
          .filter((m) => String(m.kanal || '').toLowerCase() === k.toLowerCase())
          .reduce((acc, m) => acc + m.jumlah, 0);
        return {
          kanal: k,
          unit_terjual: units,
          persentase: Math.round((units / totalSalesUnits) * 100),
        };
      });

      const distribusiUkuran = ['S', 'M', 'L', 'XL', 'Semua Ukuran'].map((uk) => {
        const prodsUk = filteredProducts.filter((p) => p.ukuran === uk);
        const prodIds = new Set(prodsUk.map((p) => p.id));
        const soldUk = salesOnly
          .filter((m) => prodIds.has(m.product_id))
          .reduce((acc, m) => acc + m.jumlah, 0);
        return {
          ukuran: uk,
          unit_terjual: soldUk,
          stok_pcs: prodsUk.reduce((acc, p) => acc + p.stok_pcs, 0),
        };
      });

      const stokHabisCount = filteredProducts.filter((p) => p.stok_pcs === 0).length;
      const stokMenipisCount = filteredProducts.filter((p) => p.stok_pcs > 0 && p.stok_pcs <= batas).length;

      return {
        kpis: {
          total_produk: filteredProducts.length,
          total_stok_pcs: filteredProducts.reduce((acc, p) => acc + p.stok_pcs, 0),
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
      const batas = storeSettings.batas_stok_menipis;
      const salesChannels = new Set(['Toko Offline', 'WhatsApp', 'Instagram']);
      const salesOnly = mutations.filter((m) => m.jenis === 'KELUAR' && salesChannels.has(m.kanal));

      const soldByProd = new Map();
      for (const m of salesOnly) {
        soldByProd.set(m.product_id, (soldByProd.get(m.product_id) || 0) + m.jumlah);
      }

      const items = products
        .map((p) => {
          const histSold = soldByProd.get(p.id) || 0;
          const basePred = Math.max(histSold + (p.stok_pcs <= batas ? 4 : 1), p.stok_pcs === 0 ? 6 : 2);
          const targetCover = Math.max(basePred, batas + 2);
          const saran = Math.max(0, targetCover - p.stok_pcs);
          let prioritas = 'Sedang';
          if (p.stok_pcs === 0 || (saran > 0 && p.stok_pcs <= 1)) prioritas = 'Kritis';
          else if (p.stok_pcs <= batas || saran >= 3) prioritas = 'Tinggi';

          return {
            product_id: p.id,
            nama_produk: p.nama_produk,
            category_id: p.category_id,
            nama_kategori: getCategoryName(p.category_id),
            warna: p.warna,
            ukuran: p.ukuran,
            stok_pcs: p.stok_pcs,
            status_stok: computeStockStatus(p.stok_pcs, batas),
            prediksi_7_hari: basePred,
            saran_tambah_pcs: saran,
            prioritas,
            mae: 1.122,
            rmse: 1.629,
          };
        })
        .sort((a, b) => {
          const prioRank = { Kritis: 0, Tinggi: 1, Sedang: 2 };
          return (
            prioRank[a.prioritas] - prioRank[b.prioritas] ||
            b.saran_tambah_pcs - a.saran_tambah_pcs ||
            a.stok_pcs - b.stok_pcs
          );
        });

      return items;
    },

    async getCachedWeeklyNarrative(periodeLabel) {
      return weeklyNarratives.get(periodeLabel) || null;
    },

    async saveWeeklyNarrative({ periode_label, narasi_poin, sumber }) {
      const existing = weeklyNarratives.get(periode_label);
      const record = {
        id: existing?.id ?? nextNarrativeId++,
        periode_label,
        narasi_poin,
        sumber: sumber === 'FALLBACK_RULE' ? 'FALLBACK_RULE' : 'LLM_PROPRIETARY',
        generated_at: new Date().toISOString(),
      };
      weeklyNarratives.set(periode_label, record);
      return record;
    },

    async uploadProductImage() {
      return null;
    },
  };
}

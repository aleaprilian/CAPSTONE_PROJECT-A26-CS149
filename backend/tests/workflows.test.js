import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { createMemoryProductRepository } from '../src/repositories/memoryProductRepository.js';
import { createAiBridgeService } from '../src/services/aiBridgeService.js';

async function startServer(options = {}) {
  const repo = options.repo || createMemoryProductRepository();
  const app = createApp(repo, options);
  const server = await new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  return { server, baseUrl, repo };
}

async function reqJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {}),
    },
  });
  const body = await res.json();
  return { status: res.status, body };
}

test('Auth, Profil, dan Pengaturan: login JWT, ubah batas stok menipis dinamis, & reset kata sandi', async () => {
  const { server, baseUrl } = await startServer();
  try {
    // 1. Login salah ditolak 401
    const badLogin = await reqJson(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ identitas: 'egi_royalthrift', kata_sandi: 'salah123' }),
    });
    assert.equal(badLogin.status, 401);
    assert.equal(badLogin.body.success, false);

    // 2. Login valid mengembalikan token & objek pengguna (kompatibel authService.js)
    const okLogin = await reqJson(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ identitas: 'egi_royalthrift', kata_sandi: 'royalstore123' }),
    });
    assert.equal(okLogin.status, 200);
    assert.ok(okLogin.body.token);
    assert.equal(okLogin.body.pengguna.nama_pengguna, 'egi_royalthrift');

    // 3. Cek sesi /auth/me dengan Bearer token
    const me = await reqJson(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${okLogin.body.token}` },
    });
    assert.equal(me.status, 200);
    assert.equal(me.body.data.nama_pengguna, 'egi_royalthrift');

    // 4. Ubah pengaturan batas_menipis dari 3 menjadi 5 & tema 'terang'
    const putSet = await reqJson(`${baseUrl}/api/v1/settings`, {
      method: 'PUT',
      body: JSON.stringify({ batas_menipis: 5, tema: 'terang', hari_pengingat: 'Jumat', jam_pengingat: '09:00' }),
    });
    assert.equal(putSet.status, 200);
    assert.equal(putSet.body.data.batasMenipis, 5);

    // Rok Plisket (id=11, stok=5) kini harus ikut berstatus 'Menipis' karena batas=5
    const rok = await reqJson(`${baseUrl}/api/v1/products/11`);
    assert.equal(rok.status, 200);
    assert.equal(rok.body.data.status_stok, 'Menipis');

    // 4b. Ubah tema gelap -> tersimpan sebagai 'dark' (patuh chk_store_settings_tema) & kembali ke terang -> 'light'
    const darkRes = await reqJson(`${baseUrl}/api/v1/settings`, {
      method: 'PUT',
      body: JSON.stringify({ tema: 'gelap' }),
    });
    assert.equal(darkRes.status, 200);
    assert.equal(darkRes.body.data.tema_kode, 'dark');
    assert.equal(darkRes.body.data.tema, 'gelap');

    const lightRes = await reqJson(`${baseUrl}/api/v1/settings`, {
      method: 'PUT',
      body: JSON.stringify({ tema: 'terang' }),
    });
    assert.equal(lightRes.status, 200);
    assert.equal(lightRes.body.data.tema_kode, 'light');
    assert.equal(lightRes.body.data.tema, 'terang');

    // 5. Ubah profil & kanal aktif
    const prof = await reqJson(`${baseUrl}/api/v1/profile`, {
      method: 'PUT',
      body: JSON.stringify({ nama_lengkap: 'Egi Royal', nama_pengguna: 'egi_owner' }),
    });
    assert.equal(prof.status, 200);
    assert.equal(prof.body.data.namaPengguna, 'egi_owner');

    const ch = await reqJson(`${baseUrl}/api/v1/store/channels`, {
      method: 'PUT',
      body: JSON.stringify({ kanal_aktif: ['Toko Offline', 'WhatsApp'] }),
    });
    assert.equal(ch.status, 200);
    assert.deepEqual(ch.body.data, ['Toko Offline', 'WhatsApp']);

    // 6. Lupa kata sandi -> verifikasi OTP -> atur ulang kata sandi
    const fp = await reqJson(`${baseUrl}/api/v1/auth/forgot-password`, {
      method: 'POST',
      body: JSON.stringify({ email: 'egi@royalstore.id' }),
    });
    assert.equal(fp.status, 200);

    const vc = await reqJson(`${baseUrl}/api/v1/auth/verify-code`, {
      method: 'POST',
      body: JSON.stringify({ email: 'egi@royalstore.id', kode: '482913' }),
    });
    assert.equal(vc.status, 200);

    const rp = await reqJson(`${baseUrl}/api/v1/auth/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ email: 'egi@royalstore.id', kode: '482913', kata_sandi_baru: 'sandiBaru2026' }),
    });
    assert.equal(rp.status, 200);

    const relogin = await reqJson(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ identitas: 'egi_owner', kata_sandi: 'sandiBaru2026' }),
    });
    assert.equal(relogin.status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Mutasi Stok, Anti-Minus, Notifikasi Dinamis, & Analitik Non-Finansial (Skenario Uji Project Plan)', async () => {
  const { server, baseUrl } = await startServer();
  try {
    // 1. Produk Rok Plisket (id=11) stok awal 5 pcs -> jual 2 pcs via WhatsApp -> sisa 3 pcs (Menipis)
    const sale = await reqJson(`${baseUrl}/api/v1/transactions`, {
      method: 'POST',
      body: JSON.stringify({ product_id: 11, jumlah: 2, kanal: 'WhatsApp' }),
    });
    assert.equal(sale.status, 201);
    assert.equal(sale.body.data.product.stok_pcs, 3);
    assert.equal(sale.body.data.product.status_stok, 'Menipis');
    assert.equal(sale.body.data.mutation.jenis, 'KELUAR');

    // Pastikan muncul di daftar notifikasi stok menipis
    const notifsBefore = await reqJson(`${baseUrl}/api/v1/notifications`);
    assert.equal(notifsBefore.status, 200);
    assert.ok(notifsBefore.body.data.some((n) => n.product_id === 11 && n.tipe_status === 'MENIPIS'));

    // 2. Penjualan pada produk stok 0 pcs (Dress Floral Midi, id=7) wajib ditolak (409 anti-minus)
    const zeroSale = await reqJson(`${baseUrl}/api/v1/mutations/sale`, {
      method: 'POST',
      body: JSON.stringify({ product_id: 7, jumlah: 1, kanal: 'Toko Offline' }),
    });
    assert.equal(zeroSale.status, 409);
    assert.equal(zeroSale.body.error.code, 'OUT_OF_STOCK');

    // 3. Penjualan melebihi sisa stok ditolak (409) & payload memuat nominal harga ditolak (400)
    const overSale = await reqJson(`${baseUrl}/api/v1/mutations/sale`, {
      method: 'POST',
      body: JSON.stringify({ product_id: 11, jumlah: 99, kanal: 'Instagram' }),
    });
    assert.equal(overSale.status, 409);

    const priceLeak = await reqJson(`${baseUrl}/api/v1/transactions`, {
      method: 'POST',
      body: JSON.stringify({ product_id: 11, jumlah: 1, kanal: 'Toko Offline', nominal: 20000 }),
    });
    assert.equal(priceLeak.status, 400);
    assert.equal(priceLeak.body.error.code, 'PRIVACY_POLICY_VIOLATION');

    // 4. Tambah stok barang masuk +10 pcs pada id=11 -> stok menjadi 13 pcs (Tersedia) & hilang dari notifikasi!
    const restock = await reqJson(`${baseUrl}/api/v1/mutations/restock`, {
      method: 'POST',
      body: JSON.stringify({ product_id: 11, jumlah: 10, kanal: 'Stok baru', catatan: 'Restock bal baru' }),
    });
    assert.equal(restock.status, 201);
    assert.equal(restock.body.data.product.stok_pcs, 13);
    assert.equal(restock.body.data.product.status_stok, 'Tersedia');

    const notifsAfter = await reqJson(`${baseUrl}/api/v1/notifications`);
    assert.equal(notifsAfter.body.data.some((n) => n.product_id === 11), false);

    // Tandai semua notifikasi dibaca
    const readAll = await reqJson(`${baseUrl}/api/v1/notifications/read-all`, { method: 'PATCH' });
    assert.equal(readAll.status, 200);

    // 5. Riwayat mutasi & ringkasan analitik bebas harga
    const mutList = await reqJson(`${baseUrl}/api/v1/mutations?product_id=11`);
    assert.equal(mutList.status, 200);
    assert.ok(mutList.body.data.length >= 2);

    const analytics = await reqJson(`${baseUrl}/api/v1/analytics/summary`);
    assert.equal(analytics.status, 200);
    assert.ok(analytics.body.data.kpis.total_stok_pcs > 0);
    assert.equal(analytics.body.data.tren_harian.length, 7);
    assert.equal(analytics.body.data.ranking_kategori.length, 6);
    assert.equal('harga' in analytics.body.data.kpis, false);

    // Filter analitik berdasarkan kategori, kanal, & ukuran (tervalidasi Joi)
    const filteredAnalytics = await reqJson(
      `${baseUrl}/api/v1/analytics/summary?kategori=Blouse&kanal=WhatsApp&ukuran=L`,
    );
    assert.equal(filteredAnalytics.status, 200);
    assert.ok(
      filteredAnalytics.body.data.ranking_produk.every(
        (p) => p.nama_kategori === 'Blouse' && p.ukuran === 'L',
      ),
    );

    const invalidAnalyticsFilter = await reqJson(
      `${baseUrl}/api/v1/analytics/summary?kanal=MarketplaceTidakValid`,
    );
    assert.equal(invalidAnalyticsFilter.status, 400);
    assert.equal(invalidAnalyticsFilter.body.error.code, 'VALIDATION_ERROR');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Integrasi AI: Caching Mingguan Restock, Fallback saat Rate-Limit 429, CV Auto-Fill, & Chat Guardrails', async () => {
  let llmCalls = 0;
  let forceRateLimit = false;

  const mockFetch = async (url) => {
    const u = String(url);
    if (u.endsWith('/api/v1/restock/narrative')) {
      llmCalls += 1;
      if (forceRateLimit) {
        return new Response(JSON.stringify({ detail: 'Quota exceeded' }), { status: 429 });
      }
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            narasi_poin: [
              { judul: 'Ringkasan AI', isi: 'Prioritaskan restock Cardigan Rajut dan Dress Floral Midi minggu ini.' },
            ],
            sumber: 'LLM_PROPRIETARY',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    if (u.endsWith('/api/v1/ai/classify')) {
      return new Response(
        JSON.stringify({
          success: true,
          data: { kategori: 'Cardigan', warna: 'Krem', confidence: 0.93, low_confidence_fallback: false },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    if (u.endsWith('/api/v1/rag/sync-stock')) {
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }
    return new Response('Not Found', { status: 404 });
  };

  const aiBridge = createAiBridgeService({
    aiServiceUrl: 'http://mock-ai:8000',
    timeoutMs: 2000,
    fetchImpl: mockFetch,
  });

  const { server, baseUrl } = await startServer({ aiBridge });
  try {
    // 1. Panggilan pertama GET /restock memanggil LLM 1x lalu menyimpan ke cache mingguan
    const r1 = await reqJson(`${baseUrl}/api/v1/restock?periode_label=2026-W50`);
    assert.equal(r1.status, 200);
    assert.equal(r1.body.data.kpis.mae, 1.122);
    assert.equal(r1.body.data.kpis.rmse, 1.629);
    assert.equal(r1.body.data.narrative.sumber, 'LLM_PROPRIETARY');
    assert.equal(r1.body.data.narrative.cache_hit, false);
    assert.equal(llmCalls, 1);

    // 2. Panggilan kedua pada minggu yang sama mengambil langsung dari cache DB (0 panggilan LLM tambahan!)
    const r2 = await reqJson(`${baseUrl}/api/v1/restock?periode_label=2026-W50`);
    assert.equal(r2.status, 200);
    assert.equal(r2.body.data.narrative.cache_hit, true);
    assert.equal(llmCalls, 1);

    // 3. Simulasi LLM kena HTTP 429 Rate-Limit -> retry backoff lalu turun mulus ke FALLBACK_RULE tanpa server crash
    forceRateLimit = true;
    const rFallback = await reqJson(`${baseUrl}/api/v1/restock/narrative`, {
      method: 'POST',
      body: JSON.stringify({ periode_label: '2026-W51', force_refresh: true }),
    });
    assert.equal(rFallback.status, 200);
    assert.equal(rFallback.body.data.sumber, 'FALLBACK_RULE');
    assert.ok(rFallback.body.data.narasi_poin.length >= 2);

    // 4. Uji CV Auto-Fill multipart/form-data dengan field "foto" (kontrak scanService.js Frontend)
    const form = new FormData();
    form.append('foto', new Blob([Buffer.from([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' }), 'cardigan.jpg');
    const cv = await reqJson(`${baseUrl}/api/v1/ai/classify`, {
      method: 'POST',
      body: form,
    });
    assert.equal(cv.status, 200);
    assert.equal(cv.body.data.kategori, 'Cardigan');
    assert.equal(cv.body.data.category_id, 2);
    assert.equal(cv.body.data.warna, 'Krem');

    // 5. Uji Chat Assistant: Guardrails menolak pertanyaan harga & politik, dan menjawab stok dari fallback DB
    const askPrice = await reqJson(`${baseUrl}/api/v1/ai/chat`, {
      method: 'POST',
      body: JSON.stringify({ message: 'Kak harga blouse satin berapa rupiah?' }),
    });
    assert.equal(askPrice.status, 200);
    assert.equal(askPrice.body.data.provider_used, 'guardrail_privacy');

    const askPolitics = await reqJson(`${baseUrl}/api/v1/ai/chat`, {
      method: 'POST',
      body: JSON.stringify({ message: 'Siapa kandidat presiden pemilu tahun depan?' }),
    });
    assert.equal(askPolitics.status, 200);
    assert.equal(askPolitics.body.data.intent, 'oot');

    const askStock = await reqJson(`${baseUrl}/api/v1/ai/chat`, {
      method: 'POST',
      body: JSON.stringify({ message: 'Ada blouse ukuran L yang masih ready?' }),
    });
    assert.equal(askStock.status, 200);
    assert.ok(askStock.body.data.matched_products.length > 0);

    // 6. Cek ketersediaan OpenAPI JSON & halaman Swagger UI
    const spec = await reqJson(`${baseUrl}/api/v1/openapi.json`);
    assert.equal(spec.status, 200);
    assert.equal(spec.body.openapi, '3.0.3');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Profil Email & Sistem OTP Reset Password Sungguhan (Random 6-digit, Single-Use, & Guard Production)', async () => {
  const sentEmails = [];
  const fakeSmtpService = {
    isConfigured: true,
    async sendPasswordResetOtp(payload) {
      sentEmails.push(payload);
      return { delivered: true, mode: 'smtp', to: payload.to };
    },
  };

  const { server, baseUrl } = await startServer({
    emailService: fakeSmtpService,
    nodeEnv: 'production',
  });

  try {
    // 1. Validasi format email tidak valid ditolak 400
    const badEmail = await reqJson(`${baseUrl}/api/v1/profile`, {
      method: 'PUT',
      body: JSON.stringify({ email: 'bukan-email-valid' }),
    });
    assert.equal(badEmail.status, 400);
    assert.equal(badEmail.body.error.code, 'VALIDATION_ERROR');

    // 2. Perbarui email profil admin ke alamat email baru
    const updatedProf = await reqJson(`${baseUrl}/api/v1/profile`, {
      method: 'PUT',
      body: JSON.stringify({ email: 'Owner.Royal@Gmail.com' }),
    });
    assert.equal(updatedProf.status, 200);
    assert.equal(updatedProf.body.data.email, 'owner.royal@gmail.com');

    // 3. Login bisa memakai email yang baru disimpan
    const emailLogin = await reqJson(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ identitas: 'owner.royal@gmail.com', kata_sandi: 'royalstore123' }),
    });
    assert.equal(emailLogin.status, 200);
    assert.equal(emailLogin.body.pengguna.email, 'owner.royal@gmail.com');

    // 4. Email lama tidak lagi diterima oleh forgot-password (404)
    const oldFp = await reqJson(`${baseUrl}/api/v1/auth/forgot-password`, {
      method: 'POST',
      body: JSON.stringify({ email: 'egi@royalstore.id' }),
    });
    assert.equal(oldFp.status, 404);
    assert.equal(oldFp.body.error.code, 'EMAIL_NOT_FOUND');

    // 5. Forgot-password ke email baru memicu SMTP dengan kode acak 6 digit dan tidak membocorkan kode di respons HTTP
    const fp = await reqJson(`${baseUrl}/api/v1/auth/forgot-password`, {
      method: 'POST',
      body: JSON.stringify({ email: 'owner.royal@gmail.com' }),
    });
    assert.equal(fp.status, 200);
    assert.equal(fp.body.data.delivery_mode, 'smtp');
    assert.equal('kode' in fp.body.data, false);
    assert.equal('code' in fp.body.data, false);
    assert.equal(sentEmails.length, 1);
    assert.equal(sentEmails[0].to, 'owner.royal@gmail.com');
    assert.match(sentEmails[0].code, /^\d{6}$/);

    const otpCode = sentEmails[0].code;
    const wrongCode = otpCode === '000000' ? '111111' : '000000';

    // 6. Kode salah ditolak 400
    const badVerify = await reqJson(`${baseUrl}/api/v1/auth/verify-code`, {
      method: 'POST',
      body: JSON.stringify({ email: 'owner.royal@gmail.com', kode: wrongCode }),
    });
    assert.equal(badVerify.status, 400);
    assert.equal(badVerify.body.error.code, 'INVALID_OTP');

    // 7. Kode asli diterima & berhasil reset password
    const okVerify = await reqJson(`${baseUrl}/api/v1/auth/verify-code`, {
      method: 'POST',
      body: JSON.stringify({ email: 'owner.royal@gmail.com', kode: otpCode }),
    });
    assert.equal(okVerify.status, 200);

    const resetOk = await reqJson(`${baseUrl}/api/v1/auth/reset-password`, {
      method: 'POST',
      body: JSON.stringify({
        email: 'owner.royal@gmail.com',
        kode: otpCode,
        kata_sandi_baru: 'sandiSuperAman2026',
      }),
    });
    assert.equal(resetOk.status, 200);

    // 8. OTP bersifat single-use: penggunaan ulang kode yang sama harus ditolak (OTP_EXPIRED)
    const reuseOtp = await reqJson(`${baseUrl}/api/v1/auth/verify-code`, {
      method: 'POST',
      body: JSON.stringify({ email: 'owner.royal@gmail.com', kode: otpCode }),
    });
    assert.equal(reuseOtp.status, 400);
    assert.equal(reuseOtp.body.error.code, 'OTP_EXPIRED');

    // 9. Login dengan kata sandi baru berhasil
    const newLogin = await reqJson(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ identitas: 'owner.royal@gmail.com', kata_sandi: 'sandiSuperAman2026' }),
    });
    assert.equal(newLogin.status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  // 10. Di production tanpa SMTP_USER/SMTP_PASS, forgot-password wajib mengembalikan 503 EMAIL_NOT_CONFIGURED
  const prodNoSmtp = await startServer({ nodeEnv: 'production' });
  try {
    const res503 = await reqJson(`${prodNoSmtp.baseUrl}/api/v1/auth/forgot-password`, {
      method: 'POST',
      body: JSON.stringify({ email: 'egi@royalstore.id' }),
    });
    assert.equal(res503.status, 503);
    assert.equal(res503.body.error.code, 'EMAIL_NOT_CONFIGURED');
  } finally {
    await new Promise((resolve) => prodNoSmtp.server.close(resolve));
  }
});

test('Transaksi Penjualan: GET /:id, PUT /:id (ubah jumlah/produk/kanal/waktu + penyesuaian stok), & DELETE /:id (kembalikan stok & anti-hapus ganda)', async () => {
  const { server, baseUrl } = await startServer();
  try {
    // 1. Produk Blouse Satin Putih (id=2) stok awal 7 pcs -> catat penjualan 2 pcs (sisa 5 pcs)
    const sale = await reqJson(`${baseUrl}/api/v1/transactions`, {
      method: 'POST',
      body: JSON.stringify({
        product_id: 2,
        jumlah: 2,
        kanal: 'WhatsApp',
        waktu_transaksi: '2026-12-16T10:00:00.000Z',
      }),
    });
    assert.equal(sale.status, 201);
    assert.equal(sale.body.data.product.stok_pcs, 5);
    const txId = sale.body.data.mutation.id;

    // 2. GET detail transaksi berdasarkan ID
    const detail = await reqJson(`${baseUrl}/api/v1/transactions/${txId}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.body.data.id, txId);
    assert.equal(detail.body.data.jumlah, 2);
    assert.equal(detail.body.data.kanal, 'WhatsApp');

    // 3. PUT ubah jumlah dari 2 -> 4 pcs & ganti kanal ke Instagram -> stok berkurang 2 lagi (5 -> 3 pcs, Menipis)
    const editSameProd = await reqJson(`${baseUrl}/api/v1/transactions/${txId}`, {
      method: 'PUT',
      body: JSON.stringify({
        product_id: 2,
        jumlah: 4,
        kanal: 'Instagram',
        waktu_transaksi: '2026-12-16T11:30:00.000Z',
      }),
    });
    assert.equal(editSameProd.status, 200);
    assert.equal(editSameProd.body.data.mutation.jumlah, 4);
    assert.equal(editSameProd.body.data.mutation.kanal, 'Instagram');
    assert.equal(editSameProd.body.data.product.stok_pcs, 3);
    assert.equal(editSameProd.body.data.product.status_stok, 'Menipis');

    // 4. PUT melebihi stok tersedia (3 + 4 = 7 pcs, coba 10 pcs) ditolak 409 INSUFFICIENT_STOCK
    const overEdit = await reqJson(`${baseUrl}/api/v1/transactions/${txId}`, {
      method: 'PUT',
      body: JSON.stringify({ product_id: 2, jumlah: 10, kanal: 'Instagram' }),
    });
    assert.equal(overEdit.status, 409);
    assert.equal(overEdit.body.error.code, 'INSUFFICIENT_STOCK');

    // 5. PUT ganti produk ke Rok Plisket (id=11, stok awal 5 pcs) jumlah 2 pcs -> id=2 kembali ke 7 pcs, id=11 menjadi 3 pcs
    const swapProd = await reqJson(`${baseUrl}/api/v1/transactions/${txId}`, {
      method: 'PUT',
      body: JSON.stringify({ product_id: 11, jumlah: 2, kanal: 'Toko Offline' }),
    });
    assert.equal(swapProd.status, 200);
    assert.equal(swapProd.body.data.mutation.product_id, 11);
    assert.equal(swapProd.body.data.product.stok_pcs, 3);
    assert.equal(swapProd.body.data.affected_products.length, 2);

    const oldProdAfterSwap = await reqJson(`${baseUrl}/api/v1/products/2`);
    assert.equal(oldProdAfterSwap.body.data.stok_pcs, 7);

    // 6. DELETE transaksi -> stok Rok Plisket (id=11) kembali dari 3 -> 5 pcs (Tersedia)
    const deleted = await reqJson(`${baseUrl}/api/v1/transactions/${txId}`, {
      method: 'DELETE',
    });
    assert.equal(deleted.status, 200);
    assert.equal(deleted.body.data.product.stok_pcs, 5);
    assert.equal(deleted.body.data.product.status_stok, 'Tersedia');

    // 7. DELETE kedua kali pada ID yang sama ditolak 404 MUTATION_NOT_FOUND (tidak mengembalikan stok dua kali)
    const deleteAgain = await reqJson(`${baseUrl}/api/v1/transactions/${txId}`, {
      method: 'DELETE',
    });
    assert.equal(deleteAgain.status, 404);
    assert.equal(deleteAgain.body.error.code, 'MUTATION_NOT_FOUND');

    const rokFinal = await reqJson(`${baseUrl}/api/v1/products/11`);
    assert.equal(rokFinal.body.data.stok_pcs, 5);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Kanal Penjualan Dinamis: tambah kanal di Profil -> bisa dipakai Catat/Ubah Penjualan, Filter Transaksi, & Analitik', async () => {
  const { server, baseUrl } = await startServer();
  try {
    // 1. Tambah kanal baru "TikTok Shop" melalui endpoint Profil /store/channels
    const updCh = await reqJson(`${baseUrl}/api/v1/store/channels`, {
      method: 'PUT',
      body: JSON.stringify({ kanal_aktif: ['Toko Offline', 'WhatsApp', 'Instagram', 'TikTok Shop'] }),
    });
    assert.equal(updCh.status, 200);
    assert.ok(updCh.body.data.includes('TikTok Shop'));

    // Pastikan GET /settings mengembalikan kanal baru tersebut
    const settings = await reqJson(`${baseUrl}/api/v1/settings`);
    assert.equal(settings.status, 200);
    assert.ok(settings.body.data.toko.kanalAktif.includes('TikTok Shop'));

    // 2. Catat penjualan memakai kanal baru "TikTok Shop"
    const sale = await reqJson(`${baseUrl}/api/v1/mutations/sale`, {
      method: 'POST',
      body: JSON.stringify({ product_id: 2, jumlah: 2, kanal: 'TikTok Shop' }),
    });
    assert.equal(sale.status, 201);
    assert.equal(sale.body.data.mutation.kanal, 'TikTok Shop');

    // 3. Filter riwayat transaksi berdasarkan kanal "TikTok Shop"
    const listFiltered = await reqJson(`${baseUrl}/api/v1/mutations?kanal=TikTok%20Shop`);
    assert.equal(listFiltered.status, 200);
    assert.equal(listFiltered.body.data.length, 1);
    assert.equal(listFiltered.body.data[0].kanal, 'TikTok Shop');

    // 4. Filter analitik berdasarkan kanal "TikTok Shop" & cek distribusi_kanal menyertakannya
    const analytics = await reqJson(`${baseUrl}/api/v1/analytics/summary?kanal=TikTok%20Shop`);
    assert.equal(analytics.status, 200);
    const tiktokRow = analytics.body.data.distribusi_kanal.find((d) => d.kanal === 'TikTok Shop');
    assert.ok(tiktokRow);
    assert.equal(tiktokRow.unit_terjual, 2);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

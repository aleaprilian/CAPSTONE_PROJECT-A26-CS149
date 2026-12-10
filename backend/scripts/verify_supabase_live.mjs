import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { createSupabaseClient } from '../src/config/supabase.js';
import { createSupabaseProductRepository } from '../src/repositories/supabaseProductRepository.js';

function loadEnvFile(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && !process.env[key]) {
      process.env[key] = val;
    }
  }
}

const customEnvPath = process.argv[2] || path.resolve(process.cwd(), '.env');
loadEnvFile(customEnvPath);

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('ERROR: SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi di .env');
  process.exit(1);
}

console.log(`Menguji koneksi live ke Supabase: ${supabaseUrl}`);

const supabase = createSupabaseClient(supabaseUrl, supabaseKey);
const repo = createSupabaseProductRepository(supabase, {
  defaultUsername: process.env.ADMIN_USERNAME || 'egi_royalthrift',
  defaultEmail: process.env.ADMIN_EMAIL || 'egi@royalstore.id',
  defaultPassword: process.env.ADMIN_PASSWORD || 'royalstore123',
  storageBucket: process.env.SUPABASE_STORAGE_BUCKET || 'product-images',
});

const app = createApp(repo);
const server = await new Promise((resolve) => {
  const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
});
const baseUrl = `http://127.0.0.1:${server.address().port}`;

async function reqJson(endpoint, options = {}) {
  const res = await fetch(`${baseUrl}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const body = await res.json();
  return { status: res.status, body };
}

let tempProductId = null;
const results = [];
const pass = (label, detail = '') => {
  results.push({ ok: true, label, detail });
  console.log(`[PASS] ${label}${detail ? ` — ${detail}` : ''}`);
};

try {
  // 1. Health check
  const health = await reqJson('/api/v1/health');
  assert.equal(health.status, 200, `Health gagal: ${JSON.stringify(health.body)}`);
  assert.equal(health.body.data.storage.mode, 'supabase');
  pass('1. GET /api/v1/health (Supabase Live)', `total_products=${health.body.data.storage.total_products}`);

  // 2. Categories (6 official categories, no Jaket)
  const cats = await reqJson('/api/v1/categories');
  assert.equal(cats.status, 200);
  const catNames = cats.body.data.map((c) => c.nama_kategori);
  assert.equal(catNames.length, 6, `Kategori tidak 6: ${catNames.join(', ')}`);
  assert.ok(!catNames.some((n) => n.toLowerCase() === 'jaket'), 'Kategori Jaket masih ada!');
  pass('2. GET /api/v1/categories (6 Kategori Resmi)', catNames.join(', '));

  // 3. Auth Login + /auth/me
  const login = await reqJson('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identitas: 'egi_royalthrift', kata_sandi: 'royalstore123' }),
  });
  assert.equal(login.status, 200, `Login gagal: ${JSON.stringify(login.body)}`);
  assert.ok(login.body.token);
  const me = await reqJson('/api/v1/auth/me', {
    headers: { Authorization: `Bearer ${login.body.token}` },
  });
  assert.equal(me.status, 200);
  pass('3. POST /api/v1/auth/login & GET /api/v1/auth/me (JWT)', `user=${me.body.data.nama_pengguna}`);

  // 4. Settings
  const settings = await reqJson('/api/v1/settings');
  assert.equal(settings.status, 200);
  pass('4. GET /api/v1/settings', `batas_menipis=${settings.body.pengaturan.batasMenipis} pcs`);

  // 5. CRUD Product (Create -> Read -> Update)
  const blouseId = cats.body.data.find((c) => c.nama_kategori === 'Blouse').id;
  const uniqueName = `Blouse Uji Live E2E ${Date.now()}`;
  const created = await reqJson('/api/v1/products', {
    method: 'POST',
    body: JSON.stringify({
      nama_produk: uniqueName,
      category_id: blouseId,
      warna: 'Putih',
      ukuran: 'M',
      stok_pcs: 5,
    }),
  });
  assert.equal(created.status, 201, `Create produk gagal: ${JSON.stringify(created.body)}`);
  tempProductId = created.body.data.id;
  pass('5. POST /api/v1/products (Create)', `id=${tempProductId}, stok=5`);

  // 6. Atomic Sale RPC (5 -> 3 -> 0) + Anti-Minus Guardrail (409)
  const sale1 = await reqJson('/api/v1/mutations/sale', {
    method: 'POST',
    body: JSON.stringify({
      product_id: tempProductId,
      jumlah: 2,
      kanal: 'WhatsApp',
      catatan: 'Uji E2E Supabase live',
    }),
  });
  assert.equal(sale1.status, 201, `Sale 1 gagal: ${JSON.stringify(sale1.body)}`);
  assert.equal(sale1.body.data.product.stok_pcs, 3);

  const sale2 = await reqJson('/api/v1/mutations/sale', {
    method: 'POST',
    body: JSON.stringify({
      product_id: tempProductId,
      jumlah: 3,
      kanal: 'Toko Offline',
    }),
  });
  assert.equal(sale2.status, 201);
  assert.equal(sale2.body.data.product.stok_pcs, 0);

  const saleZero = await reqJson('/api/v1/mutations/sale', {
    method: 'POST',
    body: JSON.stringify({
      product_id: tempProductId,
      jumlah: 1,
      kanal: 'Instagram',
    }),
  });
  assert.equal(saleZero.status, 409, `Harusnya 409 OUT_OF_STOCK, dapat ${saleZero.status}`);
  pass('6. RPC record_stock_sale + Anti-Minus 409', '5 -> 3 -> 0 -> 409 ditolak');

  // 7. Dynamic Stock Notification Trigger Check (HABIS -> auto-cleared after Restock)
  const notif1 = await reqJson('/api/v1/notifications');
  assert.equal(notif1.status, 200);
  const foundHabis = notif1.body.data.find((n) => n.product_id === tempProductId);
  assert.ok(foundHabis && foundHabis.tipe_status === 'HABIS', 'Trigger notifikasi HABIS tidak muncul!');

  const restock = await reqJson('/api/v1/mutations/restock', {
    method: 'POST',
    body: JSON.stringify({
      product_id: tempProductId,
      jumlah: 10,
      kanal: 'Penyesuaian',
      catatan: 'Uji restock E2E',
    }),
  });
  assert.equal(restock.status, 201, `Restock gagal: ${JSON.stringify(restock.body)}`);
  assert.equal(restock.body.data.product.stok_pcs, 10);

  const notif2 = await reqJson('/api/v1/notifications');
  const cleared = !notif2.body.data.some((n) => n.product_id === tempProductId);
  assert.ok(cleared, 'Trigger tidak menghapus notifikasi setelah restock > batas!');
  pass('7. RPC record_stock_in + Trigger Notifikasi Dinamis', '0 -> +10 pcs (Penyesuaian), notifikasi auto-hilang');

  // 8. Analytics Summary (Non-Financial)
  const analytics = await reqJson('/api/v1/analytics/summary');
  assert.equal(analytics.status, 200);
  const rawAnalytics = JSON.stringify(analytics.body).toLowerCase();
  assert.ok(!rawAnalytics.includes('rupiah') && !rawAnalytics.includes('harga_modal'), 'Kebocoran privasi finansial!');
  pass(
    '8. GET /api/v1/analytics/summary (Unit-Only)',
    `total_stok=${analytics.body.data.kpis.total_stok_pcs} pcs, 7d=${analytics.body.data.kpis.unit_terjual_7_hari} pcs`,
  );

  // 9. Restock Recommendations + Weekly AI Narrative DB Cache
  const restockRec = await reqJson('/api/v1/restock');
  assert.equal(restockRec.status, 200, `Restock rec gagal: ${JSON.stringify(restockRec.body)}`);
  assert.ok(Array.isArray(restockRec.body.data.narrative.narasi_poin));
  const restockRec2 = await reqJson('/api/v1/restock');
  assert.equal(restockRec2.body.data.narrative.cache_hit, true, 'Cache mingguan Supabase tidak aktif pada panggilan ke-2!');
  pass(
    '9. GET /api/v1/restock + Weekly DB Cache (ai_weekly_narratives)',
    `periode=${restockRec.body.data.periode_label}, cache_hit_2nd=${restockRec2.body.data.narrative.cache_hit}`,
  );

  // 10. AI Chat Assistant (DB-backed fallback + Privacy Guardrail)
  const chatPrice = await reqJson('/api/v1/ai/chat', {
    method: 'POST',
    body: JSON.stringify({ message: 'Berapa harga modal dan harga jual blouse ini?' }),
  });
  assert.equal(chatPrice.status, 200);
  assert.equal(chatPrice.body.data.provider_used, 'guardrail_privacy');
  pass('10. POST /api/v1/ai/chat (Guardrail Privasi Harga)', 'pertanyaan harga/modal ditolak sopan');

  // 11. Privacy Violation Guardrail on Product/Mutation
  const privTest = await reqJson('/api/v1/mutations/sale', {
    method: 'POST',
    body: JSON.stringify({ product_id: tempProductId, jumlah: 1, kanal: 'Toko Offline', harga: 50000 }),
  });
  assert.equal(privTest.status, 400);
  pass('11. Guardrail Payload Privasi (400)', 'kolom harga ditolak otomatis');

  console.log(`\n=== SEMUA ${results.length}/${results.length} PENGUJIAN LIVE SUPABASE LULUS 100% ===`);
} finally {
  if (tempProductId) {
    const del = await reqJson(`/api/v1/products/${tempProductId}`, { method: 'DELETE' });
    console.log(`[CLEANUP] Produk uji ID ${tempProductId} dihapus (HTTP ${del.status}).`);
  }
  await new Promise((resolve) => server.close(resolve));
}

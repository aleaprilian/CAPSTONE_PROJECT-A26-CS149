/**
 * Jembatan komunikasi Backend Express <-> FastAPI AI Service
 * Dilengkapi timeout ketat, retry exponential backoff (HTTP 429/503),
 * serta Rule-Based Fallback agar aplikasi tidak pernah crash saat AI timeout/kuota habis.
 */

const STORE_CONTACT = {
  alamat: 'Kota Pekanbaru, Riau',
  jamOperasional: 'Setiap hari pukul 10.00 – 21.00 WIB',
  whatsapp: '+62 852-7196-8290',
  instagram: '@royalstore522',
};

const OFF_TOPIC_PATTERNS =
  /\b(presiden|politik|pemilu|resep\s+masak|koding|javascript|python|bitcoin|kripto|judi|bola|cuaca\s+besok|matematika)\b/i;
const PRICE_QUERY_PATTERNS =
  /\b(harga|berapa\s+ribu|berapa\s+rupiah|diskon|ongkir|laba|omzet|untung|modal)\b/i;

export function getIsoWeekPeriodeLabel(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function buildRuleBasedRestockNarrative(items = [], periodeLabel = getIsoWeekPeriodeLabel()) {
  const sorted = [...items].sort(
    (a, b) => (b.saran_tambah_pcs || 0) - (a.saran_tambah_pcs || 0) || (b.prediksi_7_hari || 0) - (a.prediksi_7_hari || 0),
  );
  const needRestock = sorted.filter((x) => (x.saran_tambah_pcs || 0) > 0);
  const totalAdd = needRestock.reduce((acc, x) => acc + (x.saran_tambah_pcs || 0), 0);
  const totalPred = sorted.reduce((acc, x) => acc + (x.prediksi_7_hari || 0), 0);

  const byCat = new Map();
  for (const item of sorted) {
    const cat = item.nama_kategori || 'Pakaian';
    const prev = byCat.get(cat) || { add: 0, pred: 0 };
    byCat.set(cat, {
      add: prev.add + (item.saran_tambah_pcs || 0),
      pred: prev.pred + (item.prediksi_7_hari || 0),
    });
  }
  const rankedCats = [...byCat.entries()].sort((a, b) => b[1].add - a[1].add || b[1].pred - a[1].pred);

  const narasiPoin = [];
  if (needRestock.length > 0) {
    const topItems = needRestock
      .slice(0, 3)
      .map((x) => `${x.nama_produk} (${x.ukuran}: +${x.saran_tambah_pcs} pcs, sisa ${x.stok_pcs} pcs)`)
      .join(', ');
    narasiPoin.push({
      judul: 'Prioritas Restock Segera',
      isi: `Terdapat ${needRestock.length} varian produk yang perlu ditambah dengan total kebutuhan +${totalAdd} pcs pada periode ${periodeLabel}, terutama: ${topItems}.`,
    });
  } else {
    narasiPoin.push({
      judul: 'Ketersediaan Stok Mingguan Aman',
      isi: `Seluruh varian stok saat ini masih mencukupi proyeksi permintaan 7 hari ke depan (${totalPred} pcs) pada periode ${periodeLabel}.`,
    });
  }

  if (rankedCats.length > 0) {
    const [topCat, topStat] = rankedCats[0];
    narasiPoin.push({
      judul: 'Fokus Kategori & Ukuran',
      isi: `Kategori ${topCat} memiliki proyeksi perputaran tertinggi (${topStat.pred} pcs/minggu${topStat.add > 0 ? `, saran tambah +${topStat.add} pcs` : ''}). Utamakan pembukaan bal pada ukuran populer (M, L, dan Semua Ukuran).`,
    });
  }

  const kritisCount = sorted.filter((x) => x.prioritas === 'Kritis' || x.stok_pcs === 0).length;
  narasiPoin.push({
    judul: 'Strategi Operasional Non-Finansial',
    isi:
      kritisCount > 0
        ? `Segera isi ulang ${kritisCount} item berstatus Kritis/Habis agar pelanggan di Toko Offline, WhatsApp, dan Instagram tidak kehilangan ketersediaan ukuran.`
        : 'Pertahankan pencatatan mutasi keluar-masuk secara disiplin di seluruh kanal penjualan untuk menjaga akurasi stok real-time.',
  });

  return narasiPoin;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createAiBridgeService({
  aiServiceUrl = 'http://localhost:8000',
  aiSyncApiKey = '',
  timeoutMs = 12000,
  fetchImpl = globalThis.fetch,
} = {}) {
  const baseUrl = aiServiceUrl.replace(/\/+$/, '');

  async function fetchWithTimeout(url, options = {}, customTimeoutMs = timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), customTimeoutMs);
    try {
      return await fetchImpl(url, {
        ...options,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async generateRestockNarrative({ periodeLabel, items, preferLocalLlm = false }) {
      const safeItems = items.map((item) => ({
        product_id: item.product_id,
        nama_produk: item.nama_produk,
        nama_kategori: item.nama_kategori,
        warna: item.warna,
        ukuran: item.ukuran,
        stok_pcs: item.stok_pcs,
        prediksi_7_hari: item.prediksi_7_hari,
        saran_tambah_pcs: item.saran_tambah_pcs,
        prioritas: item.prioritas,
      }));

      if (safeItems.length === 0) {
        return {
          periode_label: periodeLabel,
          narasi_poin: buildRuleBasedRestockNarrative([], periodeLabel),
          sumber: 'FALLBACK_RULE',
          fallback_reason: 'Daftar item prediksi kosong; menggunakan template ringkasan berbasis aturan.',
        };
      }

      if (!baseUrl) {
        return {
          periode_label: periodeLabel,
          narasi_poin: buildRuleBasedRestockNarrative(safeItems, periodeLabel),
          sumber: 'FALLBACK_RULE',
          fallback_reason: 'AI_SERVICE_URL belum dikonfigurasi.',
        };
      }

      let lastReason = 'Layanan AI tidak dapat dihubungi.';
      // Maksimal 1 panggilan awal + 2 retry dengan exponential backoff pada HTTP 429/503
      for (let attempt = 0; attempt < 3; attempt += 1) {
        if (attempt > 0) {
          await sleep(350 * 2 ** (attempt - 1));
        }
        try {
          const resp = await fetchWithTimeout(`${baseUrl}/api/v1/restock/narrative`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              periode_label: periodeLabel,
              items: safeItems.slice(0, 40),
              prefer_local_llm: Boolean(preferLocalLlm),
            }),
          });

          if (resp.status === 429 || resp.status === 503) {
            lastReason = `Layanan AI terkena rate-limit/sibuk (HTTP ${resp.status}).`;
            continue;
          }

          if (!resp.ok) {
            lastReason = `Layanan AI mengembalikan HTTP ${resp.status}.`;
            break;
          }

          const payload = await resp.json();
          const data = payload?.data ?? payload;
          if (Array.isArray(data?.narasi_poin) && data.narasi_poin.length > 0) {
            const normalizedSumber =
              data.sumber === 'FALLBACK_RULE' ? 'FALLBACK_RULE' : 'LLM_PROPRIETARY';
            return {
              periode_label: periodeLabel,
              narasi_poin: data.narasi_poin,
              sumber: normalizedSumber,
              fallback_reason: data.fallback_reason || null,
            };
          }
          lastReason = 'Respons narasi AI kosong.';
          break;
        } catch (err) {
          lastReason =
            err?.name === 'AbortError'
              ? `Layanan AI melebihi batas waktu (${timeoutMs} ms).`
              : `Koneksi ke layanan AI gagal (${err?.message || 'network error'}).`;
        }
      }

      return {
        periode_label: periodeLabel,
        narasi_poin: buildRuleBasedRestockNarrative(safeItems, periodeLabel),
        sumber: 'FALLBACK_RULE',
        fallback_reason: lastReason,
      };
    },

    async classifyClothingImage({ buffer, filename = 'upload.jpg', mimetype = 'image/jpeg', categories = [] }) {
      const catByName = new Map(categories.map((c) => [c.nama_kategori.toLowerCase(), c]));

      if (baseUrl) {
        try {
          const form = new FormData();
          const blob = new Blob([buffer], { type: mimetype || 'image/jpeg' });
          form.append('foto', blob, filename);

          const resp = await fetchWithTimeout(
            `${baseUrl}/api/v1/ai/classify`,
            { method: 'POST', body: form },
            Math.max(timeoutMs, 15000),
          );

          if (resp.ok) {
            const payload = await resp.json();
            const raw = payload?.data ?? payload;
            const rawTop3 = Array.isArray(raw?.top3) ? raw.top3 : [];
            const normalizedTop3 = rawTop3
              .map((item) => {
                const name = item?.category ?? item?.kategori;
                const matched = name ? catByName.get(String(name).toLowerCase()) : null;
                const score = typeof item?.confidence === 'number'
                  ? item.confidence
                  : typeof item?.skor === 'number'
                    ? item.skor
                    : null;
                if (!matched || score === null) return null;
                return {
                  category: matched.nama_kategori,
                  kategori: matched.nama_kategori,
                  category_id: matched.id,
                  confidence: score,
                  skor: score,
                };
              })
              .filter(Boolean)
              .slice(0, 3);

            const rawCat = raw?.kategori ?? raw?.ai_detected_category ?? normalizedTop3[0]?.category ?? null;
            const matchedCat = rawCat ? catByName.get(String(rawCat).toLowerCase()) : null;
            const conf = typeof raw?.confidence === 'number'
              ? raw.confidence
              : (normalizedTop3[0]?.confidence ?? 0.75);
            const needsReview =
              typeof raw?.needs_review === 'boolean'
                ? raw.needs_review
                : Boolean(raw?.low_confidence_fallback) || conf < 0.7 || !matchedCat;

            return {
              kategori: needsReview ? null : matchedCat?.nama_kategori ?? null,
              category_id: needsReview ? null : matchedCat?.id ?? null,
              warna: raw?.warna ?? raw?.ai_detected_color ?? null,
              confidence: conf,
              low_confidence_fallback: needsReview,
              needs_review: needsReview,
              top3: normalizedTop3.map(({ category, confidence }) => ({ category, confidence })),
              top_kategori: normalizedTop3.map(({ kategori, category_id, skor }) => ({
                kategori,
                category_id,
                skor,
              })),
              model_version: raw?.model_version ?? null,
              source: 'ai_service',
            };
          }
        } catch {
          // Jatuh ke jalur fallback aman di bawah
        }
      }

      // Fallback ringan berbasis petunjuk nama file agar UI Tambah Produk tetap responsif tanpa crash
      const lowerName = String(filename || '').toLowerCase();
      const keywordMap = [
        ['Blouse', ['blouse', 'blus']],
        ['Cardigan', ['cardigan', 'kardigan']],
        ['Kemeja', ['kemeja', 'shirt', 'flanel']],
        ['Dress', ['dress', 'gaun']],
        ['Rok', ['rok', 'skirt']],
        ['Celana', ['celana', 'jeans', 'kulot', 'pants']],
      ];
      let guessed = null;
      for (const [catName, words] of keywordMap) {
        if (words.some((w) => lowerName.includes(w))) {
          guessed = catByName.get(catName.toLowerCase()) || null;
          break;
        }
      }

      return {
        kategori: guessed ? guessed.nama_kategori : null,
        category_id: guessed ? guessed.id : null,
        warna: null,
        confidence: guessed ? 0.62 : 0.0,
        low_confidence_fallback: !guessed,
        source: 'backend_fallback',
      };
    },

    async chatWithAssistant({
      message,
      sessionId = 'web-default',
      history = [],
      imageBase64 = null,
      products = [],
      userRole = 'customer',
      senderUsername = null,
    }) {
      const cleanMsg = String(message || '').trim();
      const verifiedRole = userRole === 'owner' ? 'owner' : 'customer';

      // Guardrail cepat di sisi backend untuk privasi harga & topik di luar toko
      if (PRICE_QUERY_PATTERNS.test(cleanMsg)) {
        return {
          reply:
            'Mohon maaf Kak, sistem katalog RoyalStore fokus pada informasi ketersediaan stok, warna, dan ukuran unit (tanpa memuat informasi harga). Untuk detail harga dan pembayaran, silakan hubungi admin kami via WhatsApp di +62 852-7196-8290 ya!',
          intent: 'info_pemesanan',
          provider_used: 'guardrail_privacy',
          fallback_triggered: false,
          matched_products: [],
        };
      }

      if (OFF_TOPIC_PATTERNS.test(cleanMsg)) {
        return {
          reply:
            'Mohon maaf Kak, saya adalah asisten katalog Royal Thrift Store dan hanya dapat membantu pertanyaan seputar stok pakaian (Blouse, Cardigan, Kemeja, Dress, Rok, Celana), ukuran, lokasi toko, serta cara pemesanan.',
          intent: 'oot',
          provider_used: 'guardrail_oot',
          fallback_triggered: false,
          matched_products: [],
        };
      }

      if (baseUrl) {
        try {
          const reqHeaders = { 'Content-Type': 'application/json' };
          if (verifiedRole === 'owner' && aiSyncApiKey) {
            reqHeaders['X-API-Key'] = aiSyncApiKey;
          }
          const resp = await fetchWithTimeout(`${baseUrl}/api/v1/rag/chat`, {
            method: 'POST',
            headers: reqHeaders,
            body: JSON.stringify({
              message: cleanMsg,
              session_id: sessionId,
              channel: 'web',
              user_role: verifiedRole,
              ...(senderUsername ? { sender_username: senderUsername } : {}),
              history: Array.isArray(history) ? history.slice(-6) : [],
              ...(imageBase64 ? { image_base64: imageBase64 } : {}),
            }),
          });

          if (resp.ok) {
            const payload = await resp.json();
            const d = payload?.data ?? payload;
            if (d?.reply) {
              return {
                reply: d.reply,
                intent: d.intent || 'tanya_produk',
                provider_used: d.provider_used || 'ai_service',
                fallback_triggered: Boolean(d.fallback_triggered),
                matched_products: d.matched_products || [],
              };
            }
          }
        } catch {
          // Gunakan fallback database live di bawah
        }
      }

      // Fallback deterministik langsung dari database produk live (aman dari halusinasi stok!)
      const lower = cleanMsg.toLowerCase();
      if (/\b(lokasi|alamat|jam\s*buka|operasional|peta|maps|pekanbaru)\b/.test(lower)) {
        return {
          reply: `Royal Thrift Store berlokasi di ${STORE_CONTACT.alamat} dan buka ${STORE_CONTACT.jamOperasional}. Pemesanan online dilayani via WhatsApp (${STORE_CONTACT.whatsapp}) serta Instagram (${STORE_CONTACT.instagram}).`,
          intent: 'info_toko',
          provider_used: 'fallback_db',
          fallback_triggered: true,
          matched_products: [],
        };
      }

      if (/\b(cara\s*pesan|order|beli|bayar|pengiriman)\b/.test(lower)) {
        return {
          reply: `Cara pesan di Royal Thrift Store: pilih produk & ukuran yang masih Tersedia/Menipis di katalog, lalu konfirmasi pesanan ke WhatsApp (${STORE_CONTACT.whatsapp}) atau DM Instagram (${STORE_CONTACT.instagram}).`,
          intent: 'info_pemesanan',
          provider_used: 'fallback_db',
          fallback_triggered: true,
          matched_products: [],
        };
      }

      const sizeMatch = (lower.match(/\b(xl|s|m|l)\b/i) || [])[1]?.toUpperCase() || null;
      const catNames = ['blouse', 'cardigan', 'kemeja', 'dress', 'rok', 'celana'];
      const catMatch = catNames.find((c) => lower.includes(c)) || null;

      const available = products
        .filter((p) => {
          if (p.stok_pcs <= 0) return false;
          if (catMatch && p.nama_kategori.toLowerCase() !== catMatch) return false;
          if (sizeMatch && p.ukuran !== sizeMatch && p.ukuran !== 'Semua Ukuran') return false;
          return true;
        })
        .sort((a, b) => b.stok_pcs - a.stok_pcs)
        .slice(0, 4);

      if (available.length === 0) {
        return {
          reply: `Saat ini stok ${catMatch ? `kategori ${catMatch} ` : ''}${sizeMatch ? `ukuran ${sizeMatch} ` : ''}sedang kosong di katalog aktif. Silakan cek kategori/ukuran lain atau hubungi admin di WhatsApp ${STORE_CONTACT.whatsapp}.`,
          intent: 'tanya_produk',
          provider_used: 'fallback_db',
          fallback_triggered: true,
          matched_products: [],
        };
      }

      const listText = available
        .map((p) => `${p.nama_produk} (${p.warna}, ukuran ${p.ukuran}: sisa ${p.stok_pcs} pcs)`)
        .join('; ');
      return {
        reply: `Berikut stok aktif di Royal Thrift Store: ${listText}. Hubungi admin di WhatsApp ${STORE_CONTACT.whatsapp} untuk mengamankan stok ya!`,
        intent: 'tanya_produk',
        provider_used: 'fallback_db',
        fallback_triggered: true,
        matched_products: available,
      };
    },

    notifyStockSync(syncPayload) {
      if (!baseUrl) return;
      const headers = { 'Content-Type': 'application/json' };
      if (aiSyncApiKey) headers['X-API-Key'] = aiSyncApiKey;

      fetchWithTimeout(`${baseUrl}/api/v1/rag/sync-stock`, {
        method: 'POST',
        headers,
        body: JSON.stringify(syncPayload),
      }, 3500).catch(() => {
        // Non-blocking: kegagalan sinkronisasi RAG tidak boleh menggagalkan transaksi utama
      });
    },
  };
}

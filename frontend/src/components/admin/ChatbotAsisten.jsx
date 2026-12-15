import { useEffect, useRef, useState } from 'react';
import { Bot, ChevronUp, MessageCircle, Minus, Send, X } from 'lucide-react';
import FormattedChatText from '../ui/FormattedChatText.jsx';
import { usePengaturan } from '../../context/PengaturanContext.jsx';
import { useProducts } from '../../context/ProductContext.jsx';
import { useBahasa } from '../../i18n/index.js';
import { sendChatMessage } from '../../services/aiChatService.js';
import { INTENT, jawabAsisten } from '../../utils/chatbotAsisten.js';

const PAKAI_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const JEDA_BALAS_MS = 600;
const LABEL_INTENT_EN = {
  [INTENT.STOK]: 'Stock Inquiry',
  [INTENT.RESTOCK]: 'Restock Advice',
  [INTENT.TOKO]: 'Store Info',
  [INTENT.SAPAAN]: 'Greeting',
  [INTENT.DILUAR]: 'Out of Scope',
};

// Ukuran kotak chat (piksel). Ukuran diubah lewat tepi/sudut kotak; posisi dipindah dengan menahan dan menarik tombol bulat.
const JARAK_TEPI = 8;
const LEBAR_MIN = 300;
const TINGGI_MIN = 320;
const LEBAR_AWAL = 374;
const TINGGI_AWAL = 466;
const TINGGI_JUDUL = 64;
const UKURAN_FAB = 60;
const AMBANG_TARIK = 5; // gerakan di bawah ini dianggap klik biasa, bukan tarikan

const batasi = (nilai, bawah, atas) => Math.min(atas, Math.max(bawah, nilai));

// Letak tombol bulat sebelum digeser (kanan-bawah, sama seperti tampilan sebelumnya).
function fabAwal() {
  const kanan = window.innerWidth >= 768 ? 32 : 16;
  return { x: window.innerWidth - kanan - UKURAN_FAB, y: window.innerHeight - 24 - UKURAN_FAB };
}

// Letak awal kotak: di atas tombol bulat, rata kanan (sebelum digeser).
function kotakAwal(diperkecil) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = vw < 640 ? vw - 32 : LEBAR_AWAL;
  const h = Math.min(TINGGI_AWAL, vh - 128);
  const kanan = vw >= 768 ? 32 : 16;
  const tampil = diperkecil ? TINGGI_JUDUL : h;
  return { x: vw - kanan - w, y: Math.max(JARAK_TEPI, vh - 100 - tampil), w, h };
}

// Pastikan kotak selalu berada di dalam layar.
function klem(k, tinggiTampil) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = batasi(k.w, LEBAR_MIN, vw - JARAK_TEPI * 2);
  const h = batasi(k.h, TINGGI_MIN, vh - JARAK_TEPI * 2);
  const tinggi = tinggiTampil ?? h;
  return {
    w,
    h,
    x: batasi(k.x, JARAK_TEPI, vw - w - JARAK_TEPI),
    y: batasi(k.y, JARAK_TEPI, vh - tinggi - JARAK_TEPI),
  };
}

// Batasi pergeseran (tombol bulat + kotak) agar keduanya tetap terlihat di layar.
function batasGeser(g, base, tinggiTampil, kotakTerbuka) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const f = fabAwal();
  let minX = JARAK_TEPI - f.x;
  let maxX = vw - UKURAN_FAB - JARAK_TEPI - f.x;
  let minY = JARAK_TEPI - f.y;
  let maxY = vh - UKURAN_FAB - JARAK_TEPI - f.y;
  if (kotakTerbuka && base) {
    minX = Math.max(minX, JARAK_TEPI - base.x);
    maxX = Math.min(maxX, vw - base.w - JARAK_TEPI - base.x);
    minY = Math.max(minY, JARAK_TEPI - base.y);
    maxY = Math.min(maxY, vh - tinggiTampil - JARAK_TEPI - base.y);
  }
  return { dx: batasi(g.dx, minX, maxX), dy: batasi(g.dy, minY, maxY) };
}

// Pegangan ubah ukuran: arah, kelas posisi, dan kursor.
const PEGANGAN = [
  { arah: 'n', kelas: 'left-4 right-4 top-0 h-1.5 cursor-ns-resize' },
  { arah: 's', kelas: 'bottom-0 left-4 right-4 h-1.5 cursor-ns-resize' },
  { arah: 'w', kelas: 'bottom-4 left-0 top-4 w-1.5 cursor-ew-resize' },
  { arah: 'e', kelas: 'bottom-4 right-0 top-4 w-1.5 cursor-ew-resize' },
  { arah: 'nw', kelas: 'left-0 top-0 h-4 w-4 cursor-nwse-resize' },
  { arah: 'ne', kelas: 'right-0 top-0 h-4 w-4 cursor-nesw-resize' },
  { arah: 'sw', kelas: 'bottom-0 left-0 h-4 w-4 cursor-nesw-resize' },
  { arah: 'se', kelas: 'bottom-0 right-0 h-5 w-5 cursor-nwse-resize' },
];

// Widget mengambang "Asisten AI RoyalStore" untuk halaman admin. Jawaban masih simulasi dari data stok lokal.
// Saat layanan RAG siap, ganti pemanggilan `jawabAsisten` dengan request ke backend.
export default function ChatbotAsisten() {
  const { produk } = useProducts();
  const { profil } = usePengaturan();
  const { t, isEn, bahasa } = useBahasa();
  const nama = profil.namaLengkap.split(' ')[0] || 'Admin';
  const chip = isEn
    ? ['Check Size M Stock', 'Restock Advice', 'Store Info']
    : ['Cek Stok Size M', 'Saran Restock', 'Info Toko'];
  const sapaanTeks = t(
    `Halo ${nama}! Ada yang ingin dicek dari stok Royal Thrift Store hari ini?`,
    `Hello ${nama}! What would you like to check in Royal Thrift Store inventory today?`,
  );

  const [buka, setBuka] = useState(false);
  const [diperkecil, setDiperkecil] = useState(false);
  const [intent, setIntent] = useState(INTENT.STOK);
  const [pesan, setPesan] = useState(() => [
    { id: 0, dari: 'bot', berdata: false, awal: true, teks: sapaanTeks },
  ]);

  useEffect(() => {
    setPesan((prev) => prev.map((m) => (m.awal ? { ...m, teks: sapaanTeks } : m)));
  }, [bahasa, sapaanTeks]);
  const [isi, setIsi] = useState('');
  const [menunggu, setMenunggu] = useState(0);
  const [kotak, setKotak] = useState(null); // null = letak awal; berisi { x, y, w, h } setelah ukurannya diubah (di luar pergeseran)
  const [geser, setGeser] = useState({ dx: 0, dy: 0 }); // pergeseran tombol bulat; kotak ikut bergeser sama persis
  const [, setUkuranJendela] = useState(0);

  const idBerikut = useRef(1);
  const timers = useRef(new Set());
  const akhirRef = useRef(null);
  const inputRef = useRef(null);
  const panelRef = useRef(null);
  const gerakRef = useRef(null);
  const fabRef = useRef(null);
  const habisTarikRef = useRef(false);
  const produkRef = useRef(produk);
  produkRef.current = produk;
  const kiniRef = useRef({});
  kiniRef.current = { geser, kotak, buka, diperkecil };

  useEffect(() => {
    const aktif = timers.current;
    return () => aktif.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    if (buka && !diperkecil) akhirRef.current?.scrollIntoView({ block: 'end' });
  }, [pesan, menunggu, buka, diperkecil]);

  useEffect(() => {
    if (buka && !diperkecil) inputRef.current?.focus();
  }, [buka, diperkecil]);

  // Saat kotak dibuka atau diperbesar, geser seperlunya agar seluruh kotak tetap di dalam layar.
  useEffect(() => {
    if (!buka) return;
    const { kotak: kb } = kiniRef.current;
    const base = kb ?? kotakAwal(diperkecil);
    setGeser((g) => batasGeser(g, base, diperkecil ? TINGGI_JUDUL : base.h, true));
  }, [buka, diperkecil]);

  // Jaga tombol dan kotak tetap di dalam layar saat jendela diubah ukurannya.
  useEffect(() => {
    const saatUbah = () => {
      const { geser: g, kotak: kb, buka: terbuka, diperkecil: kecil } = kiniRef.current;
      let base = kb ?? kotakAwal(kecil);
      if (kb) {
        const tampil = klem({ ...kb, x: kb.x + g.dx, y: kb.y + g.dy }, panelRef.current?.offsetHeight);
        base = { ...tampil, x: tampil.x - g.dx, y: tampil.y - g.dy };
        setKotak(base);
      }
      setGeser(batasGeser(g, base, panelRef.current?.offsetHeight ?? base.h, terbuka));
      setUkuranJendela((n) => n + 1);
    };
    window.addEventListener('resize', saatUbah);
    return () => window.removeEventListener('resize', saatUbah);
  }, []);

  // Posisi kotak yang tampil = letak dasar + pergeseran tombol bulat.
  const base = kotak ?? kotakAwal(diperkecil);
  const k = { x: base.x + geser.dx, y: base.y + geser.dy, w: base.w, h: base.h };

  // --- Memindah: tahan dan tarik tombol bulat; kotak ikut. ---
  const mulaiFab = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    habisTarikRef.current = false;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    fabRef.current = { px: e.clientX, py: e.clientY, awal: { ...geser }, bergerak: false };
  };

  const gerakFab = (e) => {
    const f = fabRef.current;
    if (!f) return;
    const dx = e.clientX - f.px;
    const dy = e.clientY - f.py;
    if (!f.bergerak && Math.hypot(dx, dy) < AMBANG_TARIK) return;
    f.bergerak = true;
    const tinggi = buka ? (panelRef.current?.offsetHeight ?? base.h) : 0;
    setGeser(batasGeser({ dx: f.awal.dx + dx, dy: f.awal.dy + dy }, base, tinggi, buka));
  };

  const lepasFab = () => {
    if (fabRef.current?.bergerak) habisTarikRef.current = true;
    fabRef.current = null;
  };

  // --- Mengubah ukuran: tarik tepi atau sudut kotak. ---
  const mulaiUbahUkuran = (e, arah) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    gerakRef.current = { arah, px: e.clientX, py: e.clientY, awal: { ...k }, geser: { ...geser } };
  };

  const ubahUkuran = (e) => {
    const g = gerakRef.current;
    if (!g) return;
    const dx = e.clientX - g.px;
    const dy = e.clientY - g.py;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const a = g.awal;
    let { x, y, w, h } = a;
    if (g.arah.includes('e')) w = batasi(a.w + dx, LEBAR_MIN, vw - JARAK_TEPI - a.x);
    if (g.arah.includes('w')) {
      const kanan = a.x + a.w;
      w = batasi(a.w - dx, LEBAR_MIN, kanan - JARAK_TEPI);
      x = kanan - w;
    }
    // Tinggi hanya bisa diubah saat kotak tidak diperkecil.
    if (!diperkecil) {
      // Bagian bawah kotak tidak boleh menutupi tombol bulat.
      const bawahMaks = Math.min(vh - JARAK_TEPI, fabAwal().y + g.geser.dy - JARAK_TEPI);
      if (g.arah.includes('s')) h = batasi(a.h + dy, TINGGI_MIN, Math.max(TINGGI_MIN, bawahMaks - a.y));
      if (g.arah.includes('n')) {
        const bawah = a.y + a.h;
        h = batasi(a.h - dy, TINGGI_MIN, bawah - JARAK_TEPI);
        y = bawah - h;
      }
    }
    // Simpan tanpa pergeseran tombol, supaya kotak tetap ikut saat tombol dipindah.
    setKotak({ x: x - g.geser.dx, y: y - g.geser.dy, w, h });
  };

  const selesaiUbahUkuran = () => {
    gerakRef.current = null;
  };

  const penanganUkuran = { onPointerMove: ubahUkuran, onPointerUp: selesaiUbahUkuran, onPointerCancel: selesaiUbahUkuran };

  const kirim = async (teks) => {
    const bersih = teks.trim();
    if (!bersih) return;
    const riwayatKini = pesan.slice(-6).map((m) => ({
      role: m.dari === 'user' ? 'user' : 'assistant',
      content: m.teks,
    }));
    setPesan((p) => [...p, { id: idBerikut.current++, dari: 'user', teks: bersih }]);
    setIsi('');
    setMenunggu((n) => n + 1);

    if (PAKAI_MOCK) {
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        const hasil = jawabAsisten(bersih, produkRef.current);
        setIntent(hasil.intent);
        setPesan((p) => [...p, { id: idBerikut.current++, dari: 'bot', teks: hasil.teks, berdata: hasil.berdata }]);
        setMenunggu((n) => n - 1);
      }, JEDA_BALAS_MS);
      timers.current.add(timer);
      return;
    }

    try {
      const data = await sendChatMessage({
        message: bersih,
        sessionId: 'admin-owner-web',
        history: riwayatKini,
      });
      const intentApi = String(data?.intent || '').toLowerCase();
      if (intentApi.includes('owner') || intentApi.includes('restock')) setIntent(INTENT.RESTOCK);
      else if (intentApi.includes('toko') || intentApi.includes('pemesanan')) setIntent(INTENT.TOKO);
      else setIntent(INTENT.STOK);
      setPesan((p) => [
        ...p,
        {
          id: idBerikut.current++,
          dari: 'bot',
          teks: data?.reply || t('Maaf, respons asisten belum tersedia.', 'Sorry, assistant response is temporarily unavailable.'),
          berdata: Boolean(data?.matched_products?.length || intentApi.includes('owner')),
        },
      ]);
    } catch {
      const hasil = jawabAsisten(bersih, produkRef.current);
      setIntent(hasil.intent);
      setPesan((p) => [...p, { id: idBerikut.current++, dari: 'bot', teks: hasil.teks, berdata: hasil.berdata }]);
    } finally {
      setMenunggu((n) => Math.max(0, n - 1));
    }
  };

  const bukaTutupFab = () => {
    // Klik yang berasal dari akhir tarikan tidak membuka/menutup kotak.
    if (habisTarikRef.current) {
      habisTarikRef.current = false;
      return;
    }
    setDiperkecil(false);
    setBuka((b) => !b);
  };

  const labelIntent = isEn ? (LABEL_INTENT_EN[intent] ?? intent) : intent;

  return (
    <>
      {buka && (
        <section
          ref={panelRef}
          aria-label={t('Asisten AI RoyalStore', 'RoyalStore AI Assistant')}
          onKeyDown={(e) => e.key === 'Escape' && setBuka(false)}
          style={{ left: k.x, top: k.y, width: k.w, height: diperkecil ? undefined : k.h }}
          className="fixed z-[45] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_20px_50px_-12px_rgba(15,23,42,0.28)]"
        >
          <div className="flex items-center gap-3 bg-[#2563EB] px-3.5 py-2.5 text-white">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20">
              <Bot size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold leading-tight">
                {t('Asisten AI RoyalStore', 'RoyalStore AI Assistant')}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 overflow-hidden whitespace-nowrap text-[11px] text-blue-100">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {t('Online · RAG Katalog Aktif', 'Online · Live Catalog RAG')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDiperkecil((d) => !d)}
              aria-label={diperkecil ? t('Perbesar chat', 'Expand chat') : t('Perkecil chat', 'Minimize chat')}
              className="rounded-lg p-1.5 hover:bg-white/15"
            >
              {diperkecil ? <ChevronUp size={16} /> : <Minus size={16} />}
            </button>
            <button
              type="button"
              onClick={() => setBuka(false)}
              aria-label={t('Tutup chat', 'Close chat')}
              className="rounded-lg p-1.5 hover:bg-white/15"
            >
              <X size={16} />
            </button>
          </div>

          {!diperkecil && (
            <>
              <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto bg-white px-3.5 pb-2 pt-3" aria-live="polite">
                <div className="self-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] text-slate-500">
                  {t(`Intent: ${labelIntent} · Konteks Toko Aktif`, `Intent: ${labelIntent} · Store Context Active`)}
                </div>
                {pesan.map((m) => (
                  <div
                    key={m.id}
                    className={
                      m.dari === 'user'
                        ? 'max-w-[85%] self-end whitespace-pre-line rounded-2xl rounded-tr-md bg-[#2563EB] px-3 py-1.5 text-[12px] leading-[1.45] text-white'
                        : `max-w-[88%] self-start whitespace-pre-line rounded-2xl rounded-tl-md border px-3 py-1.5 text-[12px] leading-[1.45] text-slate-800 ${
                            m.berdata ? 'border-blue-100 bg-blue-50' : 'border-slate-200 bg-slate-50'
                          }`
                    }
                  >
                    {m.dari === 'user' ? m.teks : <FormattedChatText text={m.teks} />}
                  </div>
                ))}
                {menunggu > 0 && (
                  <div
                    className="flex max-w-[88%] items-center gap-1 self-start rounded-2xl rounded-tl-md border border-slate-200 bg-slate-50 px-3 py-2.5"
                    role="status"
                    aria-label={t('Asisten sedang mengetik', 'Assistant is typing')}
                  >
                    {[0, 150, 300].map((d) => (
                      <span
                        key={d}
                        className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400"
                        style={{ animationDelay: `${d}ms` }}
                      />
                    ))}
                  </div>
                )}
                <div ref={akhirRef} />
              </div>

              <div className="flex shrink-0 flex-wrap gap-2 bg-white px-3.5 pb-2.5 pt-1">
                {chip.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => kirim(c)}
                    className="whitespace-nowrap rounded-full border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#2563EB] hover:bg-blue-50"
                  >
                    {c}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  kirim(isi);
                }}
                className="flex shrink-0 items-center gap-2 border-t border-slate-200 p-2"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={isi}
                  onChange={(e) => setIsi(e.target.value)}
                  placeholder={t('Tanya stok, ukuran, atau restock...', 'Ask about stock, sizes, or restock...')}
                  aria-label={t('Tulis pertanyaan', 'Write a question')}
                  className="h-9 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-[13px] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-200"
                />
                <button
                  type="submit"
                  aria-label={t('Kirim', 'Send')}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-white hover:bg-blue-700"
                >
                  <Send size={15} />
                </button>
              </form>
            </>
          )}

          {PEGANGAN.filter((p) => !diperkecil || p.arah === 'e' || p.arah === 'w').map((p) => (
            <div
              key={p.arah}
              {...penanganUkuran}
              onPointerDown={(e) => mulaiUbahUkuran(e, p.arah)}
              aria-hidden="true"
              className={`absolute z-10 touch-none ${p.kelas}`}
            >
              {p.arah === 'se' && (
                <svg viewBox="0 0 16 16" className="pointer-events-none absolute bottom-0.5 right-0.5 h-3 w-3 text-slate-400">
                  <path d="M14 6 6 14M14 10l-4 4M14 2 2 14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" fill="none" />
                </svg>
              )}
            </div>
          ))}
        </section>
      )}

      <div className="fixed bottom-6 right-4 z-[46] md:right-8" style={{ transform: `translate(${geser.dx}px, ${geser.dy}px)` }}>
        <button
          type="button"
          onClick={bukaTutupFab}
          onPointerDown={mulaiFab}
          onPointerMove={gerakFab}
          onPointerUp={lepasFab}
          onPointerCancel={lepasFab}
          aria-label={buka ? t('Tutup Asisten AI RoyalStore', 'Close RoyalStore AI Assistant') : t('Buka Asisten AI RoyalStore', 'Open RoyalStore AI Assistant')}
          aria-expanded={buka}
          title={
            buka
              ? t('Tutup Asisten AI RoyalStore. Tahan dan tarik untuk memindahkan.', 'Close RoyalStore AI Assistant. Hold and drag to move.')
              : t('Buka Asisten AI RoyalStore. Tahan dan tarik untuk memindahkan.', 'Open RoyalStore AI Assistant. Hold and drag to move.')
          }
          className="relative flex h-[60px] w-[60px] cursor-grab touch-none select-none items-center justify-center rounded-full active:cursor-grabbing bg-[#2563EB] text-white shadow-[0_12px_28px_-6px_rgba(37,99,235,0.6)] hover:bg-blue-700"
        >
          <MessageCircle size={28} />
          <span className="absolute right-0.5 top-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-500" />
        </button>
      </div>
    </>
  );
}
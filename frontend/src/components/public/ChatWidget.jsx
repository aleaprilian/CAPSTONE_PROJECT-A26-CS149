import { useEffect, useRef, useState } from 'react';
import { Bot, ChevronUp, MessageCircle, Minus, Send, X } from 'lucide-react';
import { IkonInstagram, IkonWhatsApp } from '../ui/BrandIcons.jsx';
import { KONTAK_TOKO } from '../../constants/produk.js';
import { useProducts } from '../../context/ProductContext.jsx';

const CHIP = ['Cek Stok Ukuran M', 'Info Lokasi Toko', 'Cara Pemesanan'];

const SAPAAN = {
  dari: 'bot',
  teks: 'Halo! Selamat datang di Royal Thrift Store. Ada ukuran atau model pakaian yang sedang kakak cari?',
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

// Ukuran layar tanpa scrollbar, supaya kotak sejajar persis dengan tombol bulat.
const lebarLayar = () => document.documentElement.clientWidth;
const tinggiLayar = () => document.documentElement.clientHeight;

// Letak tombol bulat sebelum digeser (kanan-bawah, sama seperti tampilan sebelumnya).
function fabAwal() {
  const kanan = window.innerWidth >= 768 ? 32 : 16;
  return { x: lebarLayar() - kanan - UKURAN_FAB, y: tinggiLayar() - 24 - UKURAN_FAB };
}

// Letak awal kotak: di atas tombol bulat, rata kanan (sebelum digeser).
function kotakAwal(diperkecil) {
  const vw = lebarLayar();
  const vh = tinggiLayar();
  const w = window.innerWidth < 640 ? vw - 32 : LEBAR_AWAL;
  const h = Math.min(TINGGI_AWAL, vh - 128);
  const kanan = window.innerWidth >= 768 ? 32 : 16;
  const tampil = diperkecil ? TINGGI_JUDUL : h;
  return { x: vw - kanan - w, y: Math.max(JARAK_TEPI, vh - 100 - tampil), w, h };
}

// Pastikan kotak selalu berada di dalam layar.
function klem(k, tinggiTampil) {
  const vw = lebarLayar();
  const vh = tinggiLayar();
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
  const vw = lebarLayar();
  const vh = tinggiLayar();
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

// Widget asisten pelanggan. Jawaban saat ini disusun dari data stok lokal (tanpa AI).
// Saat layanan chatbot RAG dari tim AI Engineer siap, ganti fungsi `jawab` dengan pemanggilan API backend
// (Gen AI diakses lewat backend, bukan langsung dari frontend).
export default function ChatWidget() {
  const { produk } = useProducts();
  const [buka, setBuka] = useState(false);
  const [pesan, setPesan] = useState([SAPAAN]);
  const [isi, setIsi] = useState('');
  const [diperkecil, setDiperkecil] = useState(false);
  const [kotak, setKotak] = useState(null); // null = letak awal; berisi { x, y, w, h } setelah ukurannya diubah (di luar pergeseran)
  const [geser, setGeser] = useState({ dx: 0, dy: 0 }); // pergeseran tombol bulat; kotak ikut bergeser sama persis
  const [, setUkuranJendela] = useState(0);

  const akhirRef = useRef(null);
  const panelRef = useRef(null);
  const gerakRef = useRef(null);
  const fabRef = useRef(null);
  const habisTarikRef = useRef(false);
  const kiniRef = useRef({});
  kiniRef.current = { geser, kotak, buka, diperkecil };

  useEffect(() => {
    if (buka && !diperkecil) akhirRef.current?.scrollIntoView({ block: 'nearest' });
  }, [pesan, buka, diperkecil]);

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
    const vw = lebarLayar();
    const vh = tinggiLayar();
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

  const jawab = (tanya) => {
    const t = tanya.toLowerCase();
    const ukuran = (t.match(/\b(xl|s|m|l)\b/i) || [])[1]?.toUpperCase();
    if (ukuran || t.includes('stok') || t.includes('ukuran')) {
      const tersedia = produk
        .filter((p) => p.stok_pcs > 0 && (!ukuran || p.ukuran === ukuran || p.ukuran === 'Semua Ukuran'))
        .sort((a, b) => b.stok_pcs - a.stok_pcs)
        .slice(0, 3);
      if (tersedia.length === 0) {
        return `Untuk ukuran ${ukuran ?? 'yang dicari'}, stok belum tersedia saat ini. Pantau katalog karena koleksi baru ditambahkan berkala.`;
      }
      return `Ukuran ${ukuran ?? 'yang tersedia'}: ${tersedia
        .map((p) => `${p.nama_produk} (${p.warna}, ${p.stok_pcs} pcs)`)
        .join('; ')}. Konfirmasi ke admin sebelum membayar ya.`;
    }
    if (t.includes('lokasi') || t.includes('alamat') || t.includes('toko')) {
      return `Toko kami di ${KONTAK_TOKO.alamat}, buka ${KONTAK_TOKO.jamOperasional}. Lihat halaman Info & Lokasi Toko untuk peta.`;
    }
    if (t.includes('pesan') || t.includes('beli') || t.includes('bayar')) {
      return 'Cek stok di katalog, konfirmasi ke admin lewat WhatsApp atau Instagram, lalu bayar tunai, transfer, atau QRIS.';
    }
    return 'Maaf, saya baru bisa membantu cek stok, lokasi toko, dan cara pemesanan. Untuk pertanyaan lain, hubungi admin lewat WhatsApp.';
  };

  const kirim = (teks) => {
    const bersih = teks.trim();
    if (!bersih) return;
    setPesan((p) => [...p, { dari: 'user', teks: bersih }, { dari: 'bot', teks: jawab(bersih) }]);
    setIsi('');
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

  return (
    <>
      {buka && (
        <section
          ref={panelRef}
          aria-label="Asisten Katalog RoyalStore"
          onKeyDown={(e) => e.key === 'Escape' && setBuka(false)}
          style={{ left: k.x, top: k.y, width: k.w, height: diperkecil ? undefined : k.h }}
          className="fixed z-[45] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_20px_50px_-12px_rgba(15,23,42,0.28)]"
        >
          <div className="flex items-center gap-3 bg-[#2563EB] px-3.5 py-2.5 text-white">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20">
              <Bot size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold leading-tight">Asisten Katalog RoyalStore</p>
              <p className="mt-0.5 flex items-center gap-1.5 overflow-hidden whitespace-nowrap text-[11px] text-blue-100">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                Online • Tanya Stok & Info Toko
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDiperkecil((d) => !d)}
              aria-label={diperkecil ? 'Perbesar chat' : 'Perkecil chat'}
              className="rounded-lg p-1.5 hover:bg-white/15"
            >
              {diperkecil ? <ChevronUp size={16} /> : <Minus size={16} />}
            </button>
            <button
              type="button"
              onClick={() => setBuka(false)}
              aria-label="Tutup chat"
              className="rounded-lg p-1.5 hover:bg-white/15"
            >
              <X size={16} />
            </button>
          </div>

          {!diperkecil && (
            <>
              <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto bg-white px-3.5 pb-2 pt-3" aria-live="polite">
                <div className="self-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] text-slate-500">
                  Mode Pelanggan
                </div>
                {pesan.map((m, i) => (
                  <div
                    key={i}
                    className={
                      m.dari === 'bot'
                        ? 'max-w-[88%] self-start rounded-2xl rounded-tl-md bg-slate-100 px-3 py-1.5 text-[12px] leading-[1.45] text-slate-800'
                        : 'max-w-[85%] self-end rounded-2xl rounded-tr-md bg-[#2563EB] px-3 py-1.5 text-[12px] leading-[1.45] text-white'
                    }
                  >
                    {m.teks}
                  </div>
                ))}
                <div className="flex flex-wrap gap-2 self-start pt-1">
                  <a
                    href={KONTAK_TOKO.whatsappUrl}
                    className="inline-flex h-7 items-center gap-1.5 rounded-xl bg-emerald-500 px-3 text-xs font-semibold text-white hover:bg-emerald-600"
                  >
                    <IkonWhatsApp className="h-3.5 w-3.5" /> WhatsApp
                  </a>
                  <a
                    href={KONTAK_TOKO.instagramUrl}
                    className="inline-flex h-7 items-center gap-1.5 rounded-xl border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <IkonInstagram className="h-3.5 w-3.5" /> Instagram
                  </a>
                </div>
                <div ref={akhirRef} />
              </div>

              <div className="flex shrink-0 gap-2 overflow-x-auto bg-white px-3.5 pb-2.5 pt-1">
                {CHIP.map((c) => (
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
                  type="text"
                  value={isi}
                  onChange={(e) => setIsi(e.target.value)}
                  placeholder="Tanya stok atau ukuran..."
                  aria-label="Tulis pertanyaan"
                  className="h-9 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-[13px] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-200"
                />
                <button
                  type="submit"
                  aria-label="Kirim"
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
          aria-label={buka ? 'Tutup chat' : 'Buka chat'}
          aria-expanded={buka}
          title={`${buka ? 'Tutup chat' : 'Buka chat'}. Tahan dan tarik untuk memindahkan.`}
          className="relative flex h-[60px] w-[60px] cursor-grab touch-none select-none items-center justify-center rounded-full active:cursor-grabbing bg-[#2563EB] text-white shadow-[0_12px_28px_-6px_rgba(37,99,235,0.6)] hover:bg-blue-700"
        >
          <MessageCircle size={28} />
        </button>
      </div>
    </>
  );
}
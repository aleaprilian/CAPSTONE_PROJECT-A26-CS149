import { useEffect, useRef, useState } from 'react';
import { Bot, ChevronUp, MessageCircle, Minus, Send, X } from 'lucide-react';
import { IkonInstagram, IkonTelegram, IkonWhatsApp } from '../ui/BrandIcons.jsx';
import FormattedChatText from '../ui/FormattedChatText.jsx';
import { KONTAK_TOKO } from '../../constants/produk.js';
import { useProducts } from '../../context/ProductContext.jsx';
import { sendChatMessage } from '../../services/aiChatService.js';

const PAKAI_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const CHIP = ['Cek Stok Ukuran M', 'Info Lokasi Toko', 'Cara Pemesanan'];
const POLA_PRIVASI_HARGA = /\b(harga|berapaan|rupiah|rp\b|modal|margin|untung|laba|omzet|diskon|murah|mahal)\b/i;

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

export default function ChatWidget() {
  const { produk } = useProducts();
  const [buka, setBuka] = useState(false);
  const [diperkecil, setDiperkecil] = useState(false);
  const [pesan, setPesan] = useState([SAPAAN]);
  const [isi, setIsi] = useState('');
  const [mengetik, setMengetik] = useState(false);
  const [k, setK] = useState(() => kotakAwal(false));
  const [geser, setGeser] = useState({ dx: 0, dy: 0 });

  const akhirRef = useRef(null);
  const panelRef = useRef(null);
  const habisTarikRef = useRef(false);
  const aksiRef = useRef(null);
  const baseKotakRef = useRef(null);
  const sessionIdRef = useRef(`session-${Date.now()}`);

  useEffect(() => {
    akhirRef.current?.scrollIntoView({ block: 'end' });
  }, [pesan, buka, mengetik]);

  useEffect(() => {
    const tanganiResize = () => {
      setK((prev) => klem(prev, diperkecil ? TINGGI_JUDUL : undefined));
      setGeser((prev) => batasGeser(prev, baseKotakRef.current, diperkecil ? TINGGI_JUDUL : k.h, buka));
    };
    window.addEventListener('resize', tanganiResize);
    return () => window.removeEventListener('resize', tanganiResize);
  }, [diperkecil, k.h, buka]);

  useEffect(() => {
    const tanganiGerak = (e) => {
      const aksi = aksiRef.current;
      if (!aksi) return;

      const dx = e.clientX - aksi.xAwal;
      const dy = e.clientY - aksi.yAwal;

      if (aksi.jenis === 'fab') {
        if (!aksi.bergerak && Math.hypot(dx, dy) < AMBANG_TARIK) return;
        if (!aksi.bergerak) {
          aksi.bergerak = true;
          habisTarikRef.current = true;
          if (buka && !baseKotakRef.current) {
            baseKotakRef.current = { ...k };
          }
        }
        const tinggiTampil = diperkecil ? TINGGI_JUDUL : k.h;
        const terikat = batasGeser({ dx: aksi.dxAwal + dx, dy: aksi.yAwalGeser + dy }, baseKotakRef.current, tinggiTampil, buka);
        setGeser(terikat);
        if (buka && baseKotakRef.current) {
          setK(klem({ ...baseKotakRef.current, x: baseKotakRef.current.x + terikat.dx, y: baseKotakRef.current.y + terikat.dy }, diperkecil ? TINGGI_JUDUL : undefined));
        }
        return;
      }

      if (aksi.jenis === 'ubah-ukuran') {
        const { arah, awal } = aksi;
        let x = awal.x;
        let y = awal.y;
        let w = awal.w;
        let h = awal.h;

        if (arah.includes('e')) {
          w = batasi(awal.w + dx, LEBAR_MIN, lebarLayar() - JARAK_TEPI - awal.x);
        }
        if (arah.includes('w')) {
          const xMaks = awal.x + awal.w - LEBAR_MIN;
          x = batasi(awal.x + dx, JARAK_TEPI, xMaks);
          w = awal.w - (x - awal.x);
        }
        if (arah.includes('s')) {
          h = batasi(awal.h + dy, TINGGI_MIN, tinggiLayar() - JARAK_TEPI - awal.y);
        }
        if (arah.includes('n')) {
          const yMaks = awal.y + awal.h - TINGGI_MIN;
          y = batasi(awal.y + dy, JARAK_TEPI, yMaks);
          h = awal.h - (y - awal.y);
        }

        const hasil = klem({ x, y, w, h });
        setK(hasil);
        if (geser.dx !== 0 || geser.dy !== 0) {
          baseKotakRef.current = { ...hasil };
        }
      }
    };

    const tanganiLepas = () => {
      aksiRef.current = null;
    };

    window.addEventListener('pointermove', tanganiGerak);
    window.addEventListener('pointerup', tanganiLepas);
    window.addEventListener('pointercancel', tanganiLepas);
    return () => {
      window.removeEventListener('pointermove', tanganiGerak);
      window.removeEventListener('pointerup', tanganiLepas);
      window.removeEventListener('pointercancel', tanganiLepas);
    };
  }, [buka, diperkecil, geser.dx, geser.dy, k]);

  const jawabLokal = (tanya) => {
    const t = tanya.toLowerCase();
    if (POLA_PRIVASI_HARGA.test(t)) {
      return 'Maaf kak, informasi harga tidak ditampilkan di sistem katalog. Untuk info harga & pemesanan langsung, silakan hubungi admin Royal Thrift Store via WhatsApp ya!';
    }
    const ukuran = (t.match(/\b(xl|s|m|l)\b/i) || [])[1]?.toUpperCase();
    const kategoriCocok = ['blouse', 'cardigan', 'kemeja', 'dress', 'rok', 'celana'].find((kItem) => t.includes(kItem));
    if (ukuran || kategoriCocok || t.includes('stok') || t.includes('ukuran') || t.includes('ada')) {
      const tersedia = (produk || [])
        .filter((p) => {
          if (p.stok_pcs <= 0) return false;
          if (ukuran && p.ukuran !== ukuran && p.ukuran !== 'Semua Ukuran') return false;
          if (kategoriCocok && p.nama_kategori?.toLowerCase() !== kategoriCocok) return false;
          return true;
        })
        .sort((a, b) => b.stok_pcs - a.stok_pcs)
        .slice(0, 3);
      if (tersedia.length === 0) {
        return `Untuk ${kategoriCocok ? `kategori ${kategoriCocok} ` : ''}${
          ukuran ? `ukuran ${ukuran}` : 'pencarian tersebut'
        }, stok belum tersedia saat ini. Pantau katalog karena koleksi baru ditambahkan berkala.`;
      }
      return `Tersedia saat ini: ${tersedia
        .map((p) => `${p.nama_produk} (${p.warna}, ${p.ukuran}, ${p.stok_pcs} pcs)`)
        .join('; ')}. Konfirmasi ke admin sebelum membayar ya.`;
    }
    if (t.includes('lokasi') || t.includes('alamat') || t.includes('toko') || t.includes('buka')) {
      return `Toko kami di ${KONTAK_TOKO.alamat}, buka ${KONTAK_TOKO.jamOperasional}. Lihat halaman Info & Lokasi Toko untuk peta.`;
    }
    if (t.includes('pesan') || t.includes('beli') || t.includes('bayar')) {
      return 'Cek stok di katalog, konfirmasi ke admin lewat WhatsApp atau Instagram, lalu bayar tunai, transfer, atau QRIS.';
    }
    return 'Maaf, saya baru bisa membantu cek stok, kategori/ukuran pakaian, lokasi toko, dan cara pemesanan. Untuk pertanyaan lain, hubungi admin lewat WhatsApp.';
  };

  const kirim = async (teks) => {
    const bersih = teks.trim();
    if (!bersih || mengetik) return;

    const riwayatBaru = [...pesan, { dari: 'user', teks: bersih }];
    setPesan(riwayatBaru);
    setIsi('');

    if (PAKAI_MOCK) {
      setPesan((p) => [...p, { dari: 'bot', teks: jawabLokal(bersih) }]);
      return;
    }

    setMengetik(true);
    try {
      const historyPayload = riwayatBaru.slice(-6).map((m) => ({
        role: m.dari === 'user' ? 'user' : 'assistant',
        content: m.teks,
      }));
      const hasil = await sendChatMessage({
        message: bersih,
        sessionId: sessionIdRef.current,
        history: historyPayload,
      });
      const balasan = hasil?.reply || hasil?.message || jawabLokal(bersih);
      setPesan((p) => [...p, { dari: 'bot', teks: balasan }]);
    } catch {
      setPesan((p) => [...p, { dari: 'bot', teks: jawabLokal(bersih) }]);
    } finally {
      setMengetik(false);
    }
  };

  const bukaTutupFab = () => {
    if (habisTarikRef.current) {
      habisTarikRef.current = false;
      return;
    }
    const akanBuka = !buka;
    setDiperkecil(false);
    setBuka(akanBuka);
    if (akanBuka) {
      const awal = kotakAwal(false);
      const tergeser = klem({
        ...awal,
        x: awal.x + geser.dx,
        y: awal.y + geser.dy,
      });
      baseKotakRef.current = { ...awal };
      setK(tergeser);
    }
  };

  const mulaiFab = (e) => {
    if (e.button !== 0) return;
    aksiRef.current = {
      jenis: 'fab',
      xAwal: e.clientX,
      yAwal: e.clientY,
      dxAwal: geser.dx,
      yAwalGeser: geser.dy,
      bergerak: false,
    };
  };

  const gerakFab = () => {};
  const lepasFab = () => {};

  const mulaiUbahUkuran = (arah) => (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    aksiRef.current = {
      jenis: 'ubah-ukuran',
      arah,
      xAwal: e.clientX,
      yAwal: e.clientY,
      awal: { ...k },
    };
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
          {!diperkecil &&
            PEGANGAN.map((peg) => (
              <div
                key={peg.arah}
                onPointerDown={mulaiUbahUkuran(peg.arah)}
                className={`absolute z-20 touch-none ${peg.kelas}`}
              />
            ))}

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
                        ? 'max-w-[88%] self-start whitespace-pre-line rounded-2xl rounded-tl-md bg-slate-100 px-3 py-1.5 text-[12px] leading-[1.45] text-slate-800'
                        : 'max-w-[85%] self-end whitespace-pre-line rounded-2xl rounded-tr-md bg-[#2563EB] px-3 py-1.5 text-[12px] leading-[1.45] text-white'
                    }
                  >
                    {m.dari === 'bot' ? <FormattedChatText text={m.teks} /> : m.teks}
                  </div>
                ))}
                {mengetik && (
                  <div className="max-w-[88%] self-start rounded-2xl rounded-tl-md bg-slate-100 px-3 py-1.5 text-[12px] text-slate-400">
                    Sedang mengetik...
                  </div>
                )}
                <div className="flex flex-wrap gap-2 self-start pt-1">
                  <a
                    href={KONTAK_TOKO.whatsappUrl}
                    className="inline-flex h-7 items-center gap-1.5 rounded-xl bg-emerald-500 px-3 text-xs font-semibold text-white hover:bg-emerald-600"
                  >
                    <IkonWhatsApp className="h-3.5 w-3.5" /> WhatsApp
                  </a>
                  <a
                    href={KONTAK_TOKO.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-7 items-center gap-1.5 rounded-xl border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <IkonInstagram className="h-3.5 w-3.5" /> Instagram
                  </a>
                  <a
                    href={KONTAK_TOKO.telegramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-7 items-center gap-1.5 rounded-xl bg-sky-500 px-3 text-xs font-semibold text-white hover:bg-sky-600"
                  >
                    <IkonTelegram className="h-3.5 w-3.5" /> Telegram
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

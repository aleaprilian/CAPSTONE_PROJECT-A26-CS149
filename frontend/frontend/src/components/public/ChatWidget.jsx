import { useEffect, useRef, useState } from 'react';
import { Bot, MessageCircle, Send, X } from 'lucide-react';
import { IkonInstagram, IkonWhatsApp } from '../ui/BrandIcons.jsx';
import { KONTAK_TOKO } from '../../constants/produk.js';
import { useProducts } from '../../context/ProductContext.jsx';

const CHIP = ['Cek Stok Ukuran M', 'Info Lokasi Toko', 'Cara Pemesanan'];

const SAPAAN = {
  dari: 'bot',
  teks: 'Halo! Selamat datang di Royal Thrift Store. Ada ukuran atau model pakaian yang sedang kakak cari?',
};

// Widget asisten pelanggan. Jawaban saat ini disusun dari data stok lokal (tanpa AI).
// Saat layanan chatbot RAG dari tim AI Engineer siap, ganti fungsi `jawab` dengan pemanggilan API backend
// (Gen AI diakses lewat backend, bukan langsung dari frontend).
export default function ChatWidget() {
  const { produk } = useProducts();
  const [buka, setBuka] = useState(false);
  const [pesan, setPesan] = useState([SAPAAN]);
  const [isi, setIsi] = useState('');
  const akhirRef = useRef(null);

  useEffect(() => {
    akhirRef.current?.scrollIntoView({ block: 'end' });
  }, [pesan, buka]);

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

  return (
    <div className="fixed bottom-6 right-4 z-40 flex flex-col items-end gap-4 md:right-8">
      {buka && (
        <section
          aria-label="Asisten Katalog RoyalStore"
          className="flex h-[466px] max-h-[calc(100vh-8rem)] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_20px_50px_-12px_rgba(15,23,42,0.28)] sm:w-[374px]"
        >
          <div className="flex items-center gap-3 bg-[#2563EB] px-3.5 py-2.5 text-white">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20">
              <Bot size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold leading-tight">Asisten Katalog RoyalStore</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-blue-100">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Online • Tanya Stok & Info Toko
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBuka(false)}
              aria-label="Tutup chat"
              className="rounded-lg p-1.5 hover:bg-white/15"
            >
              <X size={16} />
            </button>
          </div>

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
        </section>
      )}

      <button
        type="button"
        onClick={() => setBuka((b) => !b)}
        aria-label={buka ? 'Tutup chat' : 'Buka chat'}
        aria-expanded={buka}
        className="flex h-[60px] w-[60px] items-center justify-center rounded-full bg-[#2563EB] text-white shadow-[0_12px_28px_-6px_rgba(37,99,235,0.6)] hover:bg-blue-700"
      >
        <MessageCircle size={28} />
      </button>
    </div>
  );
}
import { useState } from 'react';
import { ArrowRight, Flame, Shirt } from 'lucide-react';
import StokPill from './StokPill.jsx';
import { useBahasa } from '../../i18n/index.js';

function KolaseFoto({ fotos, onGagal }) {
  const kelasImg =
    'h-full w-full object-cover transition-transform duration-300 group-hover:scale-105';

  if (fotos.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-400">
        <Shirt size={48} strokeWidth={1.5} />
      </div>
    );
  }

  if (fotos.length === 1) {
    return (
      <div className="h-full w-full overflow-hidden bg-slate-100">
        <img
          src={fotos[0].url}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => onGagal(fotos[0].url)}
          className={kelasImg}
        />
      </div>
    );
  }

  if (fotos.length === 2) {
    return (
      <div className="grid h-full w-full grid-cols-2 gap-0.5 bg-white">
        {fotos.map((f) => (
          <div key={f.url} className="overflow-hidden bg-slate-100">
            <img
              src={f.url}
              alt=""
              loading="lazy"
              decoding="async"
              onError={() => onGagal(f.url)}
              className={kelasImg}
            />
          </div>
        ))}
      </div>
    );
  }

  if (fotos.length === 3) {
    // Kolase asimetris editorial: 1 foto terbaru besar di kiri + 2 foto bertumpuk di kanan.
    return (
      <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-0.5 bg-white">
        {fotos.map((f, idx) => (
          <div key={f.url} className={`overflow-hidden bg-slate-100 ${idx === 0 ? 'row-span-2' : ''}`}>
            <img
              src={f.url}
              alt=""
              loading="lazy"
              decoding="async"
              onError={() => onGagal(f.url)}
              className={kelasImg}
            />
          </div>
        ))}
      </div>
    );
  }

  // 4+ foto: kolase 2x2 gaya cover playlist Spotify.
  return (
    <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-0.5 bg-white">
      {fotos.slice(0, 4).map((f) => (
        <div key={f.url} className="overflow-hidden bg-slate-100">
          <img
            src={f.url}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => onGagal(f.url)}
            className={kelasImg}
          />
        </div>
      ))}
    </div>
  );
}

// Kartu "Koleksi Terlaris" per kategori pakaian (bukan per nama produk).
// Menampilkan kolase adaptif (1/2/3 asimetris/4 grid 2x2) dari foto produk terbaru yang tersedia.
// Hanya menampilkan jumlah varian dan total unit yang tersedia, tanpa harga atau omzet.
export default function KategoriTerlarisCard({ kategori, peringkat, varian, totalPcs, fotos = [], onPilih }) {
  const { t, labelKategori } = useBahasa();
  const [gagal, setGagal] = useState([]);
  const namaKat = labelKategori(kategori);

  const tampilFoto = fotos.filter((f) => f?.url && !gagal.includes(f.url)).slice(0, 4);
  const tandaiGagal = (url) => setGagal((daftar) => (daftar.includes(url) ? daftar : [...daftar, url]));

  return (
    <button
      type="button"
      onClick={() => onPilih(kategori)}
      aria-label={t(
        `Lihat koleksi ${namaKat}: ${varian} varian, ${totalPcs} pcs tersedia`,
        `Browse ${namaKat} collection: ${varian} variants, ${totalPcs} pcs available`,
      )}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-left transition hover:border-blue-300 hover:shadow-[0_10px_30px_-12px_rgba(37,99,235,0.25)] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        <KolaseFoto fotos={tampilFoto} onGagal={tandaiGagal} />
        {tampilFoto.length > 0 && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-slate-900/35 to-transparent"
          />
        )}
        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#0F172A]/95 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm">
          <Flame size={12} /> {t(`Terlaris #${peringkat}`, `Top #${peringkat}`)}
        </span>
        <StokPill stok={totalPcs} className="absolute right-3 top-3 shadow-sm" />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <h3 className="text-[20px] font-bold leading-snug text-slate-900 group-hover:text-[#2563EB]">{namaKat}</h3>
        <p className="text-[13px] font-medium text-slate-600">
          {t(`${varian} varian • ${totalPcs} pcs tersedia`, `${varian} ${varian === 1 ? 'variant' : 'variants'} • ${totalPcs} pcs available`)}
        </p>
        <span className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-[#2563EB]">
          {t('Lihat koleksi', 'View collection')} <ArrowRight size={14} className="transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </button>
  );
}
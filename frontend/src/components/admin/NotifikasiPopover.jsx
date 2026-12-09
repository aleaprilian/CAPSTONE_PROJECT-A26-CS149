import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Bell, TriangleAlert } from 'lucide-react';
import { useNotifikasiStok } from '../../hooks/useNotifikasiStok.js';
import { STATUS_STOK } from '../../utils/stock.js';
import { waktuRelatif } from '../../utils/format.js';

const BATAS_TAMPIL = 6;

function ItemNotifikasi({ item, onPilih }) {
  const habis = item.status === STATUS_STOK.HABIS;
  return (
    <li>
      <button
        type="button"
        onClick={() => onPilih(item)}
        className={`flex w-full items-start gap-3.5 px-5 py-3.5 text-left transition-colors hover:bg-slate-50 ${
          item.dibaca ? '' : 'bg-blue-50/50'
        }`}
      >
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
            habis ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'
          }`}
        >
          {habis ? <TriangleAlert size={18} strokeWidth={1.8} /> : <Bell size={18} strokeWidth={1.8} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-3">
            <span className="text-sm font-bold text-slate-900">{item.nama}</span>
            <span className="flex shrink-0 items-center gap-2 text-xs text-slate-400">
              {waktuRelatif(item.sejak)}
              {!item.dibaca && <span className="h-2 w-2 rounded-full bg-blue-600" aria-label="Belum dibaca" />}
            </span>
          </span>
          <span className="mt-0.5 block text-xs text-slate-500">
            Ukuran {item.ukuran === 'Semua Ukuran' ? 'Semua Ukuran' : item.ukuran} · {habis ? 'stok ' : 'sisa '}
            <strong className={habis ? 'text-red-600' : 'text-amber-600'}>{item.stok} pcs</strong> (
            {habis ? 'habis' : 'menipis'})
          </span>
        </span>
      </button>
    </li>
  );
}

export default function NotifikasiPopover() {
  const { aktif, daftar, belumDibaca, tandaiDibaca, tandaiSemuaDibaca } = useNotifikasiStok();
  const navigate = useNavigate();
  const [buka, setBuka] = useState(false);
  const [tab, setTab] = useState('semua');
  const wadahRef = useRef(null);
  const tombolRef = useRef(null);

  // Tutup saat klik di luar area atau menekan Esc (fokus dikembalikan ke ikon lonceng).
  useEffect(() => {
    if (!buka) return undefined;
    const klikLuar = (e) => {
      if (wadahRef.current && !wadahRef.current.contains(e.target)) setBuka(false);
    };
    const tombol = (e) => {
      if (e.key === 'Escape') {
        setBuka(false);
        tombolRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', klikLuar);
    document.addEventListener('keydown', tombol);
    return () => {
      document.removeEventListener('mousedown', klikLuar);
      document.removeEventListener('keydown', tombol);
    };
  }, [buka]);

  const jumlah = {
    semua: daftar.length,
    habis: daftar.filter((n) => n.status === STATUS_STOK.HABIS).length,
    menipis: daftar.filter((n) => n.status === STATUS_STOK.MENIPIS).length,
  };
  const terfilter = tab === 'semua' ? daftar : daftar.filter((n) => n.status === tab);
  const tampil = terfilter.slice(0, BATAS_TAMPIL);
  const lencanaTombol = aktif ? belumDibaca : 0;

  const pilih = (item) => {
    tandaiDibaca(item.key);
    setBuka(false);
    navigate(`/admin/produk/${item.produkId}/ubah`);
  };

  const tabs = [
    { id: 'semua', label: 'Semua' },
    { id: STATUS_STOK.HABIS, label: 'Habis' },
    { id: STATUS_STOK.MENIPIS, label: 'Menipis' },
  ];

  return (
    <div ref={wadahRef} className="sm:relative">
      <button
        ref={tombolRef}
        type="button"
        onClick={() => setBuka((b) => !b)}
        aria-haspopup="dialog"
        aria-expanded={buka}
        aria-label={`Notifikasi stok${lencanaTombol > 0 ? `, ${lencanaTombol} belum dibaca` : ''}`}
        className={`relative flex h-11 w-11 items-center justify-center rounded-full border text-slate-600 hover:bg-slate-100 ${
          buka ? 'border-blue-300 bg-blue-50 ring-4 ring-blue-100' : 'border-slate-200 bg-slate-50'
        }`}
      >
        <Bell size={18} strokeWidth={1.8} />
        {lencanaTombol > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
            {lencanaTombol > 99 ? '99+' : lencanaTombol}
          </span>
        )}
      </button>

      {buka && (
        <section
          role="dialog"
          aria-label="Notifikasi Stok"
          className="fixed inset-x-4 top-[76px] z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_20px_50px_-12px_rgba(15,23,42,0.25)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-3 sm:w-[438px]"
        >
          <div className="px-5 pb-3 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-bold text-slate-900">Notifikasi Stok</h2>
                {aktif && belumDibaca > 0 && (
                  <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-600">
                    {belumDibaca} baru
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={tandaiSemuaDibaca}
                disabled={belumDibaca === 0}
                className="text-sm font-semibold text-blue-600 hover:underline disabled:cursor-not-allowed disabled:text-slate-300 disabled:no-underline"
              >
                Tandai semua dibaca
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter notifikasi">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  aria-pressed={tab === t.id}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    tab === t.id
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {t.label} ({jumlah[t.id]})
                </button>
              ))}
            </div>
          </div>

          {!aktif ? (
            <div className="border-t border-slate-100 px-5 py-10 text-center">
              <p className="text-sm font-semibold text-slate-900">Notifikasi aplikasi dimatikan</p>
              <p className="mt-1 text-sm text-slate-500">Aktifkan kembali di halaman Pengaturan untuk melihat notifikasi stok.</p>
              <Link
                to="/admin/pengaturan"
                onClick={() => setBuka(false)}
                className="mt-4 inline-flex h-10 items-center rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Buka Pengaturan
              </Link>
            </div>
          ) : terfilter.length === 0 ? (
            <div className="border-t border-slate-100 px-5 py-10 text-center">
              <p className="text-sm font-semibold text-slate-900">Tidak ada notifikasi</p>
              <p className="mt-1 text-sm text-slate-500">
                {tab === 'semua' ? 'Semua stok produk dalam kondisi aman.' : `Tidak ada produk berstatus ${tab} saat ini.`}
              </p>
            </div>
          ) : (
            <>
              <ul className="max-h-[430px] divide-y divide-slate-100 overflow-y-auto border-t border-slate-100">
                {tampil.map((item) => (
                  <ItemNotifikasi key={item.key} item={item} onPilih={pilih} />
                ))}
              </ul>
              <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5 text-xs">
                <p className="text-slate-500" aria-live="polite">
                  Menampilkan {tampil.length} dari {terfilter.length} notifikasi
                </p>
                <Link
                  to={tab === 'semua' ? '/admin/produk' : `/admin/produk?status=${tab}`}
                  onClick={() => setBuka(false)}
                  className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:underline"
                >
                  Lihat semua di Produk <ArrowRight size={14} />
                </Link>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
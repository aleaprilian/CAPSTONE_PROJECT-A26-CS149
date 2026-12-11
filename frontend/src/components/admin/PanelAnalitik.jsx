import { Link } from 'react-router-dom';

const kartu = 'rounded-2xl border border-slate-200 bg-white p-5 sm:p-6';

const INFO_KANAL = {
  Offline: { label: 'Toko Offline', keterangan: 'Transaksi langsung di toko', warna: 'bg-blue-600' },
  WhatsApp: { label: 'WhatsApp', keterangan: 'Pesanan lewat chat', warna: 'bg-emerald-600' },
  Instagram: { label: 'Instagram', keterangan: 'Pesanan lewat DM @royalstore522', warna: 'bg-purple-600' },
};

function Bilah({ persen, warna = 'bg-blue-600' }) {
  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
      <div className={`h-full rounded-full ${warna}`} style={{ width: `${persen}%` }} />
    </div>
  );
}

export function PanelKanal({ data, total }) {
  const online = data.filter((k) => k.nama !== 'Offline').reduce((n, k) => n + k.persen, 0);
  return (
    <section className={kartu}>
      <h2 className="text-lg font-bold">Penjualan per Kanal</h2>
      <p className="text-xs text-slate-500">Total {total} unit terjual dari 3 kanal toko</p>
      <ul className="mt-5 space-y-5">
        {data.map((k) => (
          <li key={k.nama}>
            <div className="mb-2 flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{INFO_KANAL[k.nama].label}</p>
                <p className="text-xs text-slate-500">{INFO_KANAL[k.nama].keterangan}</p>
              </div>
              <p className="whitespace-nowrap text-sm font-bold">
                {k.unit} pcs ({k.persen}%)
              </p>
            </div>
            <Bilah persen={k.persen} warna={INFO_KANAL[k.nama].warna} />
          </li>
        ))}
      </ul>
      <p className="mt-6 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-800">
        Kanal online menyumbang {online}% unit terjual
      </p>
    </section>
  );
}

export function PanelKategori({ data }) {
  const maks = Math.max(1, ...data.map((k) => k.unit));
  return (
    <section className={kartu}>
      <h2 className="text-lg font-bold">Kategori Terlaris</h2>
      <p className="text-xs text-slate-500">Unit terjual periode ini</p>
      <ul className="mt-5 space-y-4">
        {data.map((k) => (
          <li key={k.nama} className="grid grid-cols-[72px_1fr_64px] items-center gap-3 text-sm">
            <span>{k.nama}</span>
            <Bilah persen={(k.unit / maks) * 100} />
            <span className="whitespace-nowrap text-right">
              <b>{k.unit}</b> <span className="text-xs text-slate-500">({k.persen}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PanelUkuran({ data }) {
  const maks = Math.max(1, ...data.map((u) => u.unit));
  return (
    <section className={`${kartu} flex flex-col`}>
      <h2 className="text-lg font-bold">Distribusi Penjualan per Ukuran</h2>
      <p className="text-xs text-slate-500">Unit terjual per ukuran periode ini</p>
      <ul className="mt-5 flex flex-1 items-stretch justify-between gap-2">
        {data.map((u) => (
          <li key={u.nama} className="flex flex-1 flex-col items-center">
            <div className="flex h-44 w-full flex-col items-center justify-end">
              <span className="mb-1 text-sm font-bold">{u.unit}</span>
              <div className="w-full max-w-[48px] rounded-t-md bg-blue-600" style={{ height: `${(u.unit / maks) * 85}%` }} />
            </div>
            <span className="mt-2 text-center text-xs text-slate-500">{u.nama}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PanelWawasan({ hari, teks }) {
  return (
    <section className="flex flex-col rounded-2xl border border-blue-200 bg-blue-50 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Wawasan Penjualan</h2>
        <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800">{hari} hari</span>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-slate-700">{teks}</p>
      <p className="mt-auto pt-4 text-xs text-slate-500">
        Contoh ringkasan otomatis dari data dummy. Narasi dari AI generatif belum tersambung.
      </p>
      <Link
        to="/admin/rekomendasi-restock"
        className="mt-3 self-start rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
      >
        Buka Rekomendasi Restock
      </Link>
    </section>
  );
}
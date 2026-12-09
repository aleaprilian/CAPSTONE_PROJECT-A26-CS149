import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-[480px] px-4 py-28 text-center">
      <h1 className="text-2xl font-bold text-slate-900">Halaman tidak ditemukan</h1>
      <p className="mt-2 text-sm text-slate-500">Alamat yang Anda buka tidak tersedia. Kembali ke katalog untuk melanjutkan.</p>
      <Link
        to="/"
        className="mt-6 inline-flex h-11 items-center rounded-xl bg-[#2563EB] px-6 text-sm font-semibold text-white hover:bg-blue-700"
      >
        Ke Katalog Pakaian
      </Link>
    </div>
  );
}
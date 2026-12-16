import { Link } from 'react-router-dom';
import { useBahasa } from '../../i18n/index.js';

export default function NotFoundPage() {
  const { t } = useBahasa();
  return (
    <div className="mx-auto max-w-[480px] px-4 py-28 text-center">
      <h1 className="text-2xl font-bold text-slate-900">{t('Halaman tidak ditemukan', 'Page not found')}</h1>
      <p className="mt-2 text-sm text-slate-500">
        {t(
          'Alamat yang Anda buka tidak tersedia. Kembali ke katalog untuk melanjutkan.',
          'The page you are looking for is not available. Return to the catalog to continue.',
        )}
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex h-11 items-center rounded-xl bg-[#2563EB] px-6 text-sm font-semibold text-white hover:bg-blue-700"
      >
        {t('Ke Katalog Pakaian', 'Go to Clothing Catalog')}
      </Link>
    </div>
  );
}
import { useBahasa } from '../../i18n/index.js';

export default function PlaceholderPage({ judul }) {
  const { t } = useBahasa();
  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight">
        {judul === 'Halaman tidak ditemukan' ? t('Halaman tidak ditemukan', 'Page not found') : judul}
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        {t(
          'Halaman ini belum tersedia pada tahap pengembangan saat ini.',
          'This page is not available at the current stage.',
        )}
      </p>
    </div>
  );
}
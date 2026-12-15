import { useMemo } from 'react';
import { usePengaturan } from '../context/PengaturanContext.jsx';
import {
  getLocale,
  labelHari,
  labelJenisMutasi,
  labelKanal,
  labelKategori,
  labelPrioritas,
  labelStatus,
  labelUkuran,
  labelWarna,
  teks,
} from './store.js';

export * from './store.js';

/**
 * Hook reaktif untuk mengakses bahasa aktif dan helper terjemahan ID <-> EN.
 * Setiap komponen yang memakai useBahasa() otomatis merender ulang saat bahasa di Pengaturan berubah.
 */
export function useBahasa() {
  const { pengaturan } = usePengaturan();
  const bahasa = pengaturan?.bahasa === 'en' ? 'en' : 'id';

  return useMemo(() => {
    const isEn = bahasa === 'en';
    return {
      bahasa,
      isEn,
      locale: getLocale(bahasa),
      t: (idText, enText) => teks(idText, enText, bahasa),
      labelKategori: (v) => labelKategori(v, bahasa),
      labelUkuran: (v) => labelUkuran(v, bahasa),
      labelStatus: (v) => labelStatus(v, bahasa),
      labelHari: (v) => labelHari(v, bahasa),
      labelKanal: (v) => labelKanal(v, bahasa),
      labelPrioritas: (v) => labelPrioritas(v, bahasa),
      labelJenisMutasi: (v) => labelJenisMutasi(v, bahasa),
      labelWarna: (v) => labelWarna(v, bahasa),
    };
  }, [bahasa]);
}

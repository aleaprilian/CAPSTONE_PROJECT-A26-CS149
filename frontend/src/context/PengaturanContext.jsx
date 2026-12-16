import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import * as pengaturanService from '../services/pengaturanService.js';
import { setBahasa } from '../i18n/store.js';
import { setBatasMenipis } from '../utils/stock.js';

const PengaturanContext = createContext(null);
const KUNCI_BAHASA_PUBLIK = 'royalstore_bahasa_publik_v1';

function bacaBahasaPublik() {
  try {
    return localStorage.getItem(KUNCI_BAHASA_PUBLIK) === 'en' ? 'en' : 'id';
  } catch {
    return 'id';
  }
}

// Penyimpanan bersama untuk profil admin, informasi toko (kanal aktif), dan pengaturan aplikasi.
// - Area admin (/admin/*) memakai bahasa dari pengaturan admin di database (`pengaturan.bahasa`).
// - Area pelanggan/publik & autentikasi memakai bahasa lokal per browser (`bahasaPublik`, default 'id')
//   agar perubahan bahasa oleh admin tidak mengubah tampilan pelanggan.
export function PengaturanProvider({ children }) {
  const { pathname } = useLocation();
  const areaAdmin = pathname.startsWith('/admin');

  const [bahasaPublik, setBahasaPublikState] = useState(bacaBahasaPublik);
  const [data, setData] = useState(() => {
    const awal = pengaturanService.muatPengaturan();
    setBatasMenipis(awal.pengaturan.batasMenipis); // dipasang sebelum komponen pertama dirender
    const awalAdmin = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');
    setBahasa(awalAdmin ? awal.pengaturan.bahasa : bacaBahasaPublik());
    return awal;
  });
  // Pratinjau sementara tema di halaman Pengaturan sebelum tombol Simpan ditekan.
  const [temaPratinjau, setTemaPratinjau] = useState(null);

  const bahasaAktif = areaAdmin ? (data.pengaturan.bahasa === 'en' ? 'en' : 'id') : bahasaPublik;

  useLayoutEffect(() => {
    setBahasa(bahasaAktif);
  }, [bahasaAktif]);

  useEffect(() => {
    let aktif = true;
    pengaturanService.ambilPengaturanServer().then((serverData) => {
      if (!aktif || !serverData) return;
      setBatasMenipis(serverData.pengaturan.batasMenipis);
      setData(serverData);
    });
    return () => {
      aktif = false;
    };
  }, []);

  const ubahBahasaPublik = useCallback((bahasa) => {
    const bersih = bahasa === 'en' ? 'en' : 'id';
    setBahasaPublikState(bersih);
    try {
      localStorage.setItem(KUNCI_BAHASA_PUBLIK, bersih);
    } catch {
      /* abaikan bila penyimpanan tidak tersedia */
    }
  }, []);

  const simpanProfil = useCallback(async (profil) => {
    const hasil = await pengaturanService.simpanProfil(profil);
    setData((d) => ({ ...d, profil: { ...d.profil, ...hasil } }));
  }, []);

  const tambahKanal = useCallback(
    async (nama) => {
      const daftar = [...data.toko.kanalAktif, nama.trim()];
      const tersimpan = await pengaturanService.simpanKanal(daftar);
      setData((d) => ({ ...d, toko: { ...d.toko, kanalAktif: tersimpan } }));
    },
    [data.toko.kanalAktif],
  );

  const hapusKanal = useCallback(
    async (nama) => {
      const daftar = data.toko.kanalAktif.filter((k) => k !== nama);
      const tersimpan = await pengaturanService.simpanKanal(daftar);
      setData((d) => ({ ...d, toko: { ...d.toko, kanalAktif: tersimpan } }));
    },
    [data.toko.kanalAktif],
  );

  const simpanPengaturan = useCallback(async (pengaturan) => {
    const hasil = await pengaturanService.simpanPengaturan(pengaturan);
    setBatasMenipis(hasil.batasMenipis);
    setTemaPratinjau(null);
    setData((d) => ({ ...d, pengaturan: { ...d.pengaturan, ...hasil } }));
  }, []);

  const nilai = useMemo(
    () => ({
      profil: data.profil,
      toko: data.toko,
      pengaturan: data.pengaturan,
      bahasaAktif,
      bahasaPublik,
      ubahBahasaPublik,
      temaAktif: temaPratinjau ?? data.pengaturan.tema,
      setTemaPratinjau,
      kanalAktif: data.toko.kanalAktif,
      simpanProfil,
      tambahKanal,
      hapusKanal,
      simpanPengaturan,
    }),
    [
      data,
      bahasaAktif,
      bahasaPublik,
      ubahBahasaPublik,
      temaPratinjau,
      simpanProfil,
      tambahKanal,
      hapusKanal,
      simpanPengaturan,
    ],
  );

  return <PengaturanContext.Provider value={nilai}>{children}</PengaturanContext.Provider>;
}

export function usePengaturan() {
  const ctx = useContext(PengaturanContext);
  if (!ctx) throw new Error('usePengaturan harus dipakai di dalam PengaturanProvider');
  return ctx;
}

/** Daftar kanal aktif toko, mis. ['Toko Offline', 'WhatsApp', 'Instagram']. */
export function useKanalAktif() {
  return usePengaturan().kanalAktif;
}
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as pengaturanService from '../services/pengaturanService.js';
import { setBahasa } from '../i18n/store.js';
import { setBatasMenipis } from '../utils/stock.js';

const PengaturanContext = createContext(null);

// Penyimpanan bersama untuk profil admin, informasi toko (kanal aktif), dan pengaturan aplikasi.
// Halaman Transaksi cukup memakai useKanalAktif() atau <KanalPenjualanSelect /> agar pilihan
// Kanal Penjualan otomatis mengikuti daftar kanal aktif di halaman Profil.
export function PengaturanProvider({ children }) {
  const [data, setData] = useState(() => {
    const awal = pengaturanService.muatPengaturan();
    setBatasMenipis(awal.pengaturan.batasMenipis); // dipasang sebelum komponen pertama dirender
    setBahasa(awal.pengaturan.bahasa);
    return awal;
  });
  // Pratinjau sementara tema di halaman Pengaturan sebelum tombol Simpan ditekan.
  const [temaPratinjau, setTemaPratinjau] = useState(null);

  useEffect(() => {
    let aktif = true;
    pengaturanService.ambilPengaturanServer().then((serverData) => {
      if (!aktif || !serverData) return;
      setBatasMenipis(serverData.pengaturan.batasMenipis);
      setBahasa(serverData.pengaturan.bahasa);
      setData(serverData);
    });
    return () => {
      aktif = false;
    };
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
    setBahasa(hasil.bahasa);
    setTemaPratinjau(null);
    setData((d) => ({ ...d, pengaturan: { ...d.pengaturan, ...hasil } }));
  }, []);

  const nilai = useMemo(
    () => ({
      profil: data.profil,
      toko: data.toko,
      pengaturan: data.pengaturan,
      temaAktif: temaPratinjau ?? data.pengaturan.tema,
      setTemaPratinjau,
      kanalAktif: data.toko.kanalAktif,
      simpanProfil,
      tambahKanal,
      hapusKanal,
      simpanPengaturan,
    }),
    [data, temaPratinjau, simpanProfil, tambahKanal, hapusKanal, simpanPengaturan],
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
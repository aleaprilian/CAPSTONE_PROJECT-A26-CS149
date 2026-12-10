import { useCallback, useEffect, useMemo, useState } from 'react';
import { useProducts } from '../context/ProductContext.jsx';
import { usePengaturan } from '../context/PengaturanContext.jsx';
import { STATUS_STOK, getStatusStok } from '../utils/stock.js';
import api from '../services/api.js';

// Notifikasi stok disusun dari data produk yang sedang Habis atau Menipis (tanpa data harga).
// Saat VITE_USE_MOCK=false, status dibaca ikut disinkronkan ke PATCH /notifications/*.
const PAKAI_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const KUNCI = 'royalstore_notifikasi_v1';

function baca() {
  try {
    const data = JSON.parse(localStorage.getItem(KUNCI));
    return { dibaca: data?.dibaca ?? {}, sejak: data?.sejak ?? {} };
  } catch {
    return { dibaca: {}, sejak: {} };
  }
}

function tulis(data) {
  try {
    localStorage.setItem(KUNCI, JSON.stringify(data));
  } catch {
    /* penyimpanan tidak tersedia: status dibaca hanya hidup selama halaman terbuka */
  }
}

export function useNotifikasiStok() {
  const { produk, memuat } = useProducts();
  const { pengaturan } = usePengaturan();
  const [meta, setMeta] = useState(baca);

  // Satu notifikasi per produk per status. Produk yang berubah dari Menipis ke Habis menjadi notifikasi baru.
  const aktif = useMemo(
    () =>
      produk
        .map((p) => ({ p, status: getStatusStok(p.stok_pcs) }))
        .filter(({ status }) => status !== STATUS_STOK.TERSEDIA)
        .map(({ p, status }) => ({
          key: `${p.id}:${status}`,
          produkId: p.id,
          nama: p.nama_produk,
          ukuran: p.ukuran,
          stok: p.stok_pcs,
          status,
        })),
    // batasMenipis ikut sebagai dependensi agar notifikasi dihitung ulang setelah Pengaturan disimpan
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [produk, pengaturan.batasMenipis],
  );

  // Catat waktu pertama kali notifikasi muncul dan buang catatan notifikasi yang sudah tidak berlaku.
  useEffect(() => {
    if (memuat) return;
    const kunciAktif = new Set(aktif.map((n) => n.key));
    setMeta((lama) => {
      const sejak = {};
      const dibaca = {};
      let berubah = false;
      for (const k of kunciAktif) {
        if (lama.sejak[k]) sejak[k] = lama.sejak[k];
        else {
          sejak[k] = Date.now();
          berubah = true;
        }
        if (lama.dibaca[k]) dibaca[k] = true;
      }
      if (Object.keys(lama.sejak).length !== Object.keys(sejak).length) berubah = true;
      if (Object.keys(lama.dibaca).length !== Object.keys(dibaca).length) berubah = true;
      if (!berubah) return lama;
      const baru = { sejak, dibaca };
      tulis(baru);
      return baru;
    });
  }, [aktif, memuat]);

  const daftar = useMemo(
    () =>
      aktif
        .map((n) => ({ ...n, sejak: meta.sejak[n.key] ?? Date.now(), dibaca: Boolean(meta.dibaca[n.key]) }))
        .sort(
          (a, b) =>
            b.sejak - a.sejak ||
            Number(b.status === STATUS_STOK.HABIS) - Number(a.status === STATUS_STOK.HABIS) ||
            a.stok - b.stok,
        ),
    [aktif, meta],
  );

  const tandaiDibaca = useCallback((key) => {
    setMeta((lama) => {
      if (lama.dibaca[key]) return lama;
      const baru = { ...lama, dibaca: { ...lama.dibaca, [key]: true } };
      tulis(baru);
      return baru;
    });
    if (!PAKAI_MOCK) {
      const productId = String(key).split(':')[0];
      if (/^\d+$/.test(productId)) {
        api.patch(`/notifications/${productId}/read`).catch(() => {});
      }
    }
  }, []);

  const tandaiSemuaDibaca = useCallback(() => {
    setMeta((lama) => {
      const dibaca = { ...lama.dibaca };
      aktif.forEach((n) => {
        dibaca[n.key] = true;
      });
      const baru = { ...lama, dibaca };
      tulis(baru);
      return baru;
    });
    if (!PAKAI_MOCK) {
      api.patch('/notifications/read-all').catch(() => {});
    }
  }, [aktif]);

  return {
    aktif: pengaturan.notifikasiAplikasi,
    daftar,
    belumDibaca: daftar.filter((n) => !n.dibaca).length,
    tandaiDibaca,
    tandaiSemuaDibaca,
  };
}
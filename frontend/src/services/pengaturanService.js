import api, { AppError, normalisasiGalat } from './api.js';
import { PENGATURAN_AWAL } from '../constants/pengaturan.js';
import { teks } from '../i18n/store.js';
import { daftarkanNamaPenggunaSimulasi, perbaruiEmailSimulasi } from './authService.js';

const PAKAI_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));
const KUNCI = 'royalstore_pengaturan_v1';

// Kontrak API yang diusulkan (sepakati dengan tim backend):
//   GET /settings                -> { profil, toko, pengaturan }
//   PUT /profile                 { nama_lengkap, nama_pengguna, email, foto_url }
//   PUT /store/channels          { kanal_aktif: ["Toko Offline", ...] }
//   PUT /settings                { batas_menipis, notifikasi_aplikasi, pengingat_restock, hari_pengingat, jam_pengingat, ... }
//   PUT /profile/password        (lihat authService.ubahKataSandi)

const salinAwal = () => JSON.parse(JSON.stringify(PENGATURAN_AWAL));

function baca() {
  try {
    const mentah = localStorage.getItem(KUNCI);
    if (mentah) {
      const data = JSON.parse(mentah);
      const awal = salinAwal();
      return {
        profil: { ...awal.profil, ...data.profil },
        toko: { ...awal.toko, ...data.toko },
        pengaturan: { ...awal.pengaturan, ...data.pengaturan },
      };
    }
  } catch {
    /* jatuh ke nilai awal */
  }
  return salinAwal();
}

function tulis(data) {
  try {
    localStorage.setItem(KUNCI, JSON.stringify(data));
  } catch {
    /* penyimpanan penuh atau dinonaktifkan: perubahan tetap hidup di memori */
  }
}

/**
 * Memuat pengaturan. Pada mode simulasi dibaca langsung (sinkron) dari localStorage
 * agar batas stok sudah benar sebelum halaman pertama dirender.
 * Saat backend siap, panggil GET /settings sebelum merender aplikasi (mis. di main.jsx).
 */
export function muatPengaturan() {
  return baca();
}

/**
 * Mengambil pengaturan terbaru dari server REST API saat VITE_USE_MOCK=false.
 * Mengembalikan null pada mode simulasi agar tidak memicu pemanggilan jaringan.
 */
export async function ambilPengaturanServer() {
  if (PAKAI_MOCK) return null;
  try {
    const { data } = await api.get('/settings');
    const paket = data?.data ?? data;
    const awal = salinAwal();
    const gabungan = {
      profil: { ...awal.profil, ...(paket?.profil ?? {}) },
      toko: { ...awal.toko, ...(paket?.toko ?? {}) },
      pengaturan: { ...awal.pengaturan, ...(paket?.pengaturan ?? {}) },
    };
    tulis(gabungan);
    return gabungan;
  } catch {
    return null;
  }
}

export async function simpanProfil(profil) {
  try {
    if (PAKAI_MOCK) {
      await tunggu(600);
      const data = baca();
      data.profil = { ...data.profil, ...profil };
      tulis(data);
      if (data.profil.namaPengguna) daftarkanNamaPenggunaSimulasi(data.profil.namaPengguna);
      if (data.profil.email) perbaruiEmailSimulasi(data.profil.email);
      return data.profil;
    }
    const payload = {
      nama_lengkap: profil.namaLengkap,
      nama_pengguna: profil.namaPengguna,
      foto_url: profil.fotoUrl,
    };
    if (profil.email !== undefined) {
      payload.email = profil.email;
    }
    const { data } = await api.put('/profile', payload);
    const tersimpan = data?.data ?? profil;
    const lokal = baca();
    lokal.profil = { ...lokal.profil, ...tersimpan };
    tulis(lokal);
    return tersimpan;
  } catch (error) {
    throw normalisasiGalat(error, teks('Profil gagal disimpan.', 'Failed to save profile.'));
  }
}

export async function simpanKanal(kanalAktif) {
  try {
    if (PAKAI_MOCK) {
      await tunggu(300);
      if (kanalAktif.length === 0) throw new AppError(teks('Minimal harus ada satu kanal aktif.', 'At least one active channel is required.'));
      const data = baca();
      data.toko = { ...data.toko, kanalAktif };
      tulis(data);
      return kanalAktif;
    }
    const { data } = await api.put('/store/channels', { kanal_aktif: kanalAktif });
    const tersimpan = Array.isArray(data?.data) && data.data.length > 0 ? data.data : kanalAktif;
    const lokal = baca();
    lokal.toko = { ...lokal.toko, kanalAktif: tersimpan };
    tulis(lokal);
    return tersimpan;
  } catch (error) {
    throw normalisasiGalat(error, teks('Kanal aktif gagal disimpan.', 'Failed to save active channels.'));
  }
}

export async function simpanPengaturan(pengaturan) {
  try {
    if (PAKAI_MOCK) {
      await tunggu(700);
      const data = baca();
      data.pengaturan = { ...data.pengaturan, ...pengaturan };
      tulis(data);
      return data.pengaturan;
    }
    await api.put('/settings', {
      batas_menipis: pengaturan.batasMenipis,
      notifikasi_aplikasi: pengaturan.notifikasiAplikasi,
      pengingat_restock: pengaturan.pengingatRestock,
      hari_pengingat: pengaturan.hariPengingat,
      jam_pengingat: pengaturan.jamPengingat,
      bahasa: pengaturan.bahasa,
      tema: pengaturan.tema,
    });
    const lokal = baca();
    lokal.pengaturan = { ...lokal.pengaturan, ...pengaturan };
    tulis(lokal);
    return pengaturan;
  } catch (error) {
    throw normalisasiGalat(error, teks('Pengaturan gagal disimpan.', 'Failed to save settings.'));
  }
}
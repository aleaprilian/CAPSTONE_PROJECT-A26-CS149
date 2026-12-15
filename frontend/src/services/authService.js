import api, { AppError, normalisasiGalat } from './api.js';
import { simpanSesi, hapusSesi } from './authStorage.js';
import { teks } from '../i18n/store.js';

const PAKAI_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));

// Akun simulasi (hanya aktif saat VITE_USE_MOCK bukan "false").
// Saat backend siap, ganti dengan endpoint /auth/* tanpa mengubah komponen.
export const AKUN_SIMULASI = {
  identitas: ['egi', 'egi@royalstore.id', 'egi_royalthrift'],
  kataSandi: 'royalstore123',
  kodeVerifikasi: '482913',
  profil: { id: 1, nama: 'Egi', peran: 'Admin', email: 'egi@royalstore.id' },
};

export function samarkanEmail(email) {
  const [nama = '', domain = ''] = email.split('@');
  return `${nama.slice(0, 1)}***@${domain}`;
}

export async function masuk({ identitas, kataSandi }) {
  try {
    if (PAKAI_MOCK) {
      await tunggu(700);
      const cocok =
        AKUN_SIMULASI.identitas.includes(identitas.trim().toLowerCase()) &&
        kataSandi === AKUN_SIMULASI.kataSandi;
      if (!cocok) throw new AppError(teks('Nama pengguna atau kata sandi salah. Periksa lalu coba lagi.', 'Incorrect username or password. Please check and try again.'), { status: 401 });
      const sesi = { token: 'token-simulasi', pengguna: AKUN_SIMULASI.profil };
      simpanSesi(sesi);
      return sesi;
    }
    const { data } = await api.post('/auth/login', { identitas, kata_sandi: kataSandi });
    const sesi = { token: data.token, pengguna: data.pengguna };
    simpanSesi(sesi);
    return sesi;
  } catch (error) {
    throw normalisasiGalat(error, teks('Gagal masuk. Coba lagi.', 'Failed to sign in. Please try again.'));
  }
}

export function keluar() {
  hapusSesi();
}

export async function kirimKodeVerifikasi(email) {
  try {
    if (PAKAI_MOCK) {
      await tunggu(800);
      if (email.trim().toLowerCase() !== AKUN_SIMULASI.profil.email.toLowerCase()) {
        throw new AppError(teks('Email tidak terdaftar sebagai akun admin Royal Thrift Store.', 'Email is not registered as a Royal Thrift Store admin account.'), { status: 404 });
      }
      return { email: AKUN_SIMULASI.profil.email, deliveryMode: 'mock' };
    }
    const { data } = await api.post('/auth/forgot-password', { email }, { timeout: 20000 });
    return {
      email: data?.data?.email || email.trim().toLowerCase(),
      deliveryMode: data?.data?.delivery_mode || 'smtp',
    };
  } catch (error) {
    throw normalisasiGalat(error, teks('Kode verifikasi gagal dikirim. Coba lagi.', 'Failed to send verification code. Please try again.'));
  }
}

export async function verifikasiKode({ email, kode }) {
  try {
    if (PAKAI_MOCK) {
      await tunggu(700);
      if (kode !== AKUN_SIMULASI.kodeVerifikasi) {
        throw new AppError(teks('Kode verifikasi salah. Periksa kode di email Anda lalu coba lagi.', 'Incorrect verification code. Please check your email and try again.'), { status: 400 });
      }
      return { email };
    }
    await api.post('/auth/verify-code', { email, kode });
    return { email };
  } catch (error) {
    throw normalisasiGalat(error, teks('Verifikasi kode gagal. Coba lagi.', 'Code verification failed. Please try again.'));
  }
}

export async function aturUlangKataSandi({ email, kode, kataSandiBaru }) {
  try {
    if (PAKAI_MOCK) {
      await tunggu(800);
      // Server memeriksa ulang kode verifikasi sebelum mengizinkan penggantian kata sandi.
      if (kode !== AKUN_SIMULASI.kodeVerifikasi) {
        throw new AppError(
          teks('Sesi verifikasi tidak valid. Ulangi proses lupa kata sandi.', 'Invalid verification session. Please restart the forgot password flow.'),
          { status: 403 },
        );
      }
      if (kataSandiBaru === AKUN_SIMULASI.kataSandi) {
        const msg = teks('Kata sandi baru harus berbeda dari kata sandi sebelumnya.', 'New password must differ from the previous password.');
        throw new AppError(msg, {
          status: 422,
          fieldErrors: { kataSandiBaru: msg },
        });
      }
      // Hanya di memori: kembali ke nilai awal saat halaman dimuat ulang.
      AKUN_SIMULASI.kataSandi = kataSandiBaru;
      return { email };
    }
    await api.post('/auth/reset-password', { email, kode, kata_sandi_baru: kataSandiBaru });
    return { email };
  } catch (error) {
    throw normalisasiGalat(error, teks('Kata sandi gagal diperbarui. Coba lagi.', 'Failed to update password. Please try again.'));
  }
}


/** Simulasi: nama pengguna baru dari halaman Profil ikut dapat dipakai untuk masuk. */
export function daftarkanNamaPenggunaSimulasi(namaPengguna) {
  const baru = namaPengguna.trim().toLowerCase();
  if (!AKUN_SIMULASI.identitas.includes(baru)) AKUN_SIMULASI.identitas = [...AKUN_SIMULASI.identitas, baru];
}

/** Simulasi: email baru dari halaman Profil ikut dipakai untuk masuk & lupa kata sandi. */
export function perbaruiEmailSimulasi(email) {
  const baru = String(email || '').trim().toLowerCase();
  if (!baru) return;
  const lama = AKUN_SIMULASI.profil.email.toLowerCase();
  AKUN_SIMULASI.profil = { ...AKUN_SIMULASI.profil, email: baru };
  AKUN_SIMULASI.identitas = [...new Set([...AKUN_SIMULASI.identitas.filter((id) => id !== lama), baru])];
}

export async function ubahKataSandi({ kataSandiSaatIni, kataSandiBaru }) {
  try {
    if (PAKAI_MOCK) {
      await tunggu(800);
      if (kataSandiSaatIni !== AKUN_SIMULASI.kataSandi) {
        const msg = teks('Kata sandi saat ini salah. Periksa lalu coba lagi.', 'Current password is incorrect. Please check and try again.');
        throw new AppError(msg, {
          status: 403,
          fieldErrors: { kataSandiSaatIni: teks('Kata sandi saat ini salah.', 'Current password is incorrect.') },
        });
      }
      if (kataSandiBaru === kataSandiSaatIni) {
        const msg = teks('Kata sandi baru harus berbeda dari kata sandi saat ini.', 'New password must differ from current password.');
        throw new AppError(msg, {
          status: 422,
          fieldErrors: { kataSandiBaru: msg },
        });
      }
      AKUN_SIMULASI.kataSandi = kataSandiBaru; // hanya di memori, kembali ke awal saat halaman dimuat ulang
      return true;
    }
    await api.put('/profile/password', { kata_sandi_saat_ini: kataSandiSaatIni, kata_sandi_baru: kataSandiBaru });
    return true;
  } catch (error) {
    throw normalisasiGalat(error, teks('Kata sandi gagal diperbarui. Coba lagi.', 'Failed to update password. Please try again.'));
  }
}
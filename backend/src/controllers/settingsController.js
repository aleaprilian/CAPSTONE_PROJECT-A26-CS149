import { AppError } from '../utils/errors.js';
import { assertPrivacySafeObject, validateSettingsPayload } from '../utils/mutationValidation.js';

export function createSettingsController(repo) {
  return {
    async getSettings(_req, res) {
      const bundle = await repo.getSettingsBundle();
      res.status(200).json({
        success: true,
        ...bundle,
        data: bundle,
      });
    },

    async updateSettings(req, res) {
      const updates = validateSettingsPayload(req.body || {});
      if (Object.keys(updates).length === 0) {
        throw new AppError(400, 'Tidak ada field pengaturan yang dikirim.', 'EMPTY_UPDATE');
      }
      const updated = await repo.updateSettings(updates);
      res.status(200).json({
        success: true,
        message: 'Pengaturan toko berhasil disimpan.',
        data: updated,
      });
    },

    async updateProfile(req, res) {
      const body = req.body || {};
      assertPrivacySafeObject(body);

      const namaLengkap = body.nama_lengkap ?? body.namaLengkap;
      const namaPengguna = body.nama_pengguna ?? body.namaPengguna;
      const email = body.email ?? body.alamat_email ?? body.alamatEmail;
      const fotoUrl = body.foto_url !== undefined ? body.foto_url : body.fotoUrl;

      const patch = {};
      if (namaLengkap !== undefined) {
        if (typeof namaLengkap !== 'string' || !namaLengkap.trim()) {
          throw new AppError(400, 'Nama lengkap tidak boleh kosong.', 'VALIDATION_ERROR');
        }
        patch.nama_lengkap = namaLengkap.trim().slice(0, 100);
      }
      if (namaPengguna !== undefined) {
        const cleanUser = String(namaPengguna || '').trim();
        if (!/^[a-zA-Z0-9_.]{3,60}$/.test(cleanUser)) {
          throw new AppError(
            400,
            'Nama pengguna harus 3-60 karakter huruf, angka, titik (.), atau garis bawah (_).',
            'VALIDATION_ERROR',
          );
        }
        patch.nama_pengguna = cleanUser;
      }
      if (email !== undefined) {
        const cleanEmail = String(email || '').trim().toLowerCase();
        if (!cleanEmail || cleanEmail.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          const err = new AppError(400, 'Format alamat email tidak valid.', 'VALIDATION_ERROR');
          err.fieldErrors = { email: 'Format alamat email tidak valid.' };
          throw err;
        }
        patch.email = cleanEmail;
      }
      if (fotoUrl !== undefined) {
        patch.foto_url = fotoUrl ? String(fotoUrl).trim() : null;
      }

      if (Object.keys(patch).length === 0) {
        throw new AppError(400, 'Tidak ada perubahan profil yang dikirim.', 'EMPTY_UPDATE');
      }

      const profil = await repo.updateProfile(patch);
      res.status(200).json({
        success: true,
        message: 'Profil berhasil diperbarui.',
        data: profil,
      });
    },

    async updatePassword(req, res) {
      const body = req.body || {};
      const saatIni = body.kata_sandi_saat_ini ?? body.kataSandiSaatIni;
      const baru = body.kata_sandi_baru ?? body.kataSandiBaru;

      if (!saatIni || !baru) {
        throw new AppError(400, 'Kata sandi saat ini dan kata sandi baru wajib diisi.', 'VALIDATION_ERROR');
      }
      if (String(baru).length < 6) {
        throw new AppError(400, 'Kata sandi baru minimal 6 karakter.', 'VALIDATION_ERROR');
      }

      await repo.changePassword(saatIni, baru);
      res.status(200).json({
        success: true,
        message: 'Kata sandi berhasil diperbarui.',
        data: { updated: true },
      });
    },

    async updateChannels(req, res) {
      const body = req.body || {};
      const list = body.kanal_aktif ?? body.kanalAktif;
      if (!Array.isArray(list) || list.length === 0) {
        throw new AppError(400, 'Minimal harus ada satu kanal penjualan aktif.', 'VALIDATION_ERROR');
      }
      const seen = new Set();
      const cleaned = [];
      for (const raw of list) {
        let nama = String(raw || '').trim().replace(/\s+/g, ' ');
        if (!nama) continue;
        if (/^(toko\s*)?offline$/i.test(nama)) nama = 'Toko Offline';
        if (nama.length > 30) {
          throw new AppError(400, 'Nama kanal maksimal 30 karakter.', 'VALIDATION_ERROR');
        }
        if (/^(semua|stok\s*baru|penyesuaian)$/i.test(nama)) {
          throw new AppError(
            400,
            `Nama kanal "${nama}" tidak dapat dipakai sebagai kanal penjualan.`,
            'VALIDATION_ERROR',
          );
        }
        const key = nama.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          cleaned.push(nama);
        }
        if (cleaned.length >= 8) break;
      }
      if (cleaned.length === 0) {
        throw new AppError(400, 'Minimal harus ada satu kanal penjualan aktif.', 'VALIDATION_ERROR');
      }
      const updated = await repo.updateChannels(cleaned);
      res.status(200).json({
        success: true,
        message: 'Kanal penjualan aktif berhasil diperbarui.',
        data: updated,
      });
    },
  };
}

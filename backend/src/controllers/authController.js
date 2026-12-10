import { signAuthToken, verifyAuthToken } from '../utils/authCrypto.js';
import { AppError } from '../utils/errors.js';

export function createAuthController(repo, { jwtSecret = 'royalstore-dev-jwt-secret-a26-cs149' } = {}) {
  return {
    async login(req, res) {
      const body = req.body || {};
      const identitas = body.identitas ?? body.username ?? body.nama_pengguna ?? '';
      const kataSandi = body.kata_sandi ?? body.kataSandi ?? body.password ?? '';

      if (!String(identitas).trim() || !String(kataSandi)) {
        throw new AppError(400, 'Nama pengguna dan kata sandi wajib diisi.', 'VALIDATION_ERROR');
      }

      const pengguna = await repo.authenticateUser(identitas, kataSandi);
      const token = signAuthToken(
        { sub: pengguna.id, username: pengguna.nama_pengguna, role: pengguna.peran },
        jwtSecret,
      );

      res.status(200).json({
        success: true,
        message: 'Berhasil masuk.',
        token,
        pengguna,
        data: { token, pengguna },
      });
    },

    async me(req, res) {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const decoded = verifyAuthToken(token, jwtSecret);
      const bundle = await repo.getSettingsBundle();

      res.status(200).json({
        success: true,
        data: {
          id: decoded.sub,
          nama: bundle.profil.namaLengkap,
          nama_pengguna: bundle.profil.namaPengguna,
          peran: bundle.profil.peran,
          email: bundle.profil.email,
          foto_url: bundle.profil.fotoUrl,
        },
      });
    },

    async forgotPassword(req, res) {
      const email = req.body?.email;
      if (!email || !String(email).trim()) {
        throw new AppError(400, 'Alamat email wajib diisi.', 'VALIDATION_ERROR');
      }
      const result = await repo.requestPasswordReset(email);
      res.status(200).json({
        success: true,
        message: 'Kode verifikasi telah dikirim ke email terdaftar.',
        data: result,
      });
    },

    async verifyCode(req, res) {
      const { email, kode } = req.body || {};
      if (!email || !kode) {
        throw new AppError(400, 'Email dan kode verifikasi wajib diisi.', 'VALIDATION_ERROR');
      }
      const result = await repo.verifyResetCode(email, kode);
      res.status(200).json({
        success: true,
        message: 'Kode verifikasi valid.',
        data: result,
      });
    },

    async resetPassword(req, res) {
      const body = req.body || {};
      const email = body.email;
      const kode = body.kode;
      const kataSandiBaru = body.kata_sandi_baru ?? body.kataSandiBaru;

      if (!email || !kode || !kataSandiBaru) {
        throw new AppError(400, 'Email, kode verifikasi, dan kata sandi baru wajib diisi.', 'VALIDATION_ERROR');
      }
      if (String(kataSandiBaru).length < 6) {
        throw new AppError(400, 'Kata sandi baru minimal 6 karakter.', 'VALIDATION_ERROR');
      }

      const result = await repo.resetPasswordWithCode(email, kode, kataSandiBaru);
      res.status(200).json({
        success: true,
        message: 'Kata sandi berhasil diperbarui.',
        data: result,
      });
    },
  };
}

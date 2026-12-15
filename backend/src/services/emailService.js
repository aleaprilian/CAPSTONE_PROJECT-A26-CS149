import nodemailer from 'nodemailer';
import { AppError } from '../utils/errors.js';

/**
 * Layanan pengiriman email OTP reset password berbasis SMTP (Gmail App Password / SMTP standar).
 * - Jika SMTP_USER & SMTP_PASS dikonfigurasi -> mengirim email OTP sungguhan ke inbox.
 * - Jika belum dikonfigurasi:
 *   - Di production -> melempar error 503 EMAIL_NOT_CONFIGURED agar tidak menipu pengguna.
 *   - Di development/test -> mode simulasi lokal agar pengujian tetap berjalan tanpa SMTP.
 */
export function createEmailService({
  smtpHost = 'smtp.gmail.com',
  smtpPort = 465,
  smtpSecure = true,
  smtpUser = '',
  smtpPass = '',
  smtpFrom = '',
  nodeEnv = 'development',
} = {}) {
  const cleanUser = String(smtpUser || '').trim();
  const cleanPass = String(smtpPass || '').replace(/\s+/g, '').trim();
  const isConfigured = Boolean(cleanUser && cleanPass);
  const fromAddress = String(smtpFrom || '').trim() || (cleanUser ? `RoyalStore <${cleanUser}>` : 'RoyalStore <no-reply@royalstore.my.id>');

  let transporter = null;
  function getTransporter() {
    if (!transporter) {
      transporter = nodemailer.createTransport({
        host: smtpHost || 'smtp.gmail.com',
        port: Number(smtpPort) || 465,
        secure: Boolean(smtpSecure),
        auth: {
          user: cleanUser,
          pass: cleanPass,
        },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
      });
    }
    return transporter;
  }

  return {
    isConfigured,

    async sendPasswordResetOtp({ to, code, expiresMinutes = 5, userName = 'Admin' }) {
      if (!isConfigured) {
        if (nodeEnv === 'production') {
          throw new AppError(
            503,
            'Layanan email OTP belum dikonfigurasi di server (SMTP_USER dan SMTP_PASS belum diatur).',
            'EMAIL_NOT_CONFIGURED',
          );
        }
        return { delivered: false, mode: 'mock', to };
      }

      const subject = `Kode Verifikasi Reset Kata Sandi RoyalStore: ${code}`;
      const text = [
        `Halo ${userName},`,
        '',
        'Kami menerima permintaan untuk mengatur ulang kata sandi akun admin Royal Thrift Store (RoyalStore).',
        '',
        `Kode Verifikasi (OTP): ${code}`,
        `Masa berlaku: ${expiresMinutes} menit`,
        '',
        'Jangan bagikan kode ini kepada siapa pun. Jika Anda tidak merasa meminta reset kata sandi, abaikan email ini.',
        '',
        '— Tim RoyalStore (Royal Thrift Store)',
      ].join('\n');

      const html = `
        <div style="font-family:Inter,Segoe UI,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#f8fafc;color:#0f172a;">
          <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:28px;">
            <p style="margin:0;font-size:20px;font-weight:800;letter-spacing:-0.02em;">
              <span style="color:#2563eb;">Royal</span><span style="color:#0f172a;">Store</span>
            </p>
            <h1 style="margin:18px 0 8px;font-size:20px;font-weight:700;color:#0f172a;">Kode Verifikasi Reset Kata Sandi</h1>
            <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
              Halo <strong>${String(userName).replace(/[<>&"]/g, '')}</strong>, gunakan kode 6 digit di bawah ini untuk mengatur ulang kata sandi akun admin Royal Thrift Store Anda.
            </p>
            <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:18px;text-align:center;">
              <span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:32px;font-weight:800;letter-spacing:8px;color:#1d4ed8;">${code}</span>
            </div>
            <p style="margin:18px 0 0;font-size:13px;line-height:1.6;color:#64748b;">
              Kode ini berlaku selama <strong>${expiresMinutes} menit</strong> dan hanya dapat digunakan satu kali. Jangan bagikan kode ini kepada siapa pun.
            </p>
          </div>
          <p style="margin:14px 0 0;text-align:center;font-size:11px;color:#94a3b8;">
            RoyalStore • Sistem Manajemen Stok Royal Thrift Store
          </p>
        </div>
      `;

      try {
        await getTransporter().sendMail({
          from: fromAddress,
          to,
          subject,
          text,
          html,
        });
        return { delivered: true, mode: 'smtp', to };
      } catch (err) {
        console.error('[RoyalStore SMTP] Gagal mengirim email OTP:', err?.message || err);
        throw new AppError(
          502,
          'Gagal mengirim kode verifikasi ke email. Periksa konfigurasi SMTP atau coba lagi beberapa saat.',
          'EMAIL_SEND_FAILED',
        );
      }
    },
  };
}

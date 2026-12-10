import api, { normalisasiGalat } from './api.js';

const buka = (res) => res.data?.data ?? res.data;

export async function sendChatMessage({ message, sessionId = 'web-katalog', history = [] }) {
  try {
    const res = await api.post(
      '/ai/chat',
      {
        message,
        session_id: sessionId,
        history: history.slice(-6),
      },
      { timeout: 20000 },
    );
    return buka(res);
  } catch (error) {
    throw normalisasiGalat(error, 'Asisten sedang sibuk. Silakan coba lagi atau hubungi admin via WhatsApp.');
  }
}

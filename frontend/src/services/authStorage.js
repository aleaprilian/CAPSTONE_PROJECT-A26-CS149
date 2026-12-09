const KUNCI = 'royalstore_sesi';

export function simpanSesi(sesi) {
  try {
    sessionStorage.setItem(KUNCI, JSON.stringify(sesi));
  } catch {
    /* penyimpanan tidak tersedia: sesi hanya hidup selama halaman terbuka */
  }
}

export function bacaSesi() {
  try {
    const mentah = sessionStorage.getItem(KUNCI);
    return mentah ? JSON.parse(mentah) : null;
  } catch {
    return null;
  }
}

export function hapusSesi() {
  try {
    sessionStorage.removeItem(KUNCI);
  } catch {
    /* abaikan */
  }
}

export function ambilToken() {
  return bacaSesi()?.token ?? null;
}
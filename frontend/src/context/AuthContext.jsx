import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import * as authService from '../services/authService.js';
import { bacaSesi } from '../services/authStorage.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [sesi, setSesi] = useState(() => bacaSesi());
  // true sesaat setelah admin sengaja keluar, supaya ProtectedRoute mengarahkan ke katalog (bukan ke /masuk).
  const [sengajaKeluar, setSengajaKeluar] = useState(false);

  const masuk = useCallback(async (kredensial) => {
    const hasil = await authService.masuk(kredensial);
    setSesi(hasil);
    setSengajaKeluar(false);
    return hasil;
  }, []);

  const keluar = useCallback(() => {
    authService.keluar();
    setSengajaKeluar(true);
    setSesi(null);
  }, []);

  const selesaiKeluar = useCallback(() => setSengajaKeluar(false), []);

  const nilai = useMemo(
    () => ({
      pengguna: sesi?.pengguna ?? null,
      sudahMasuk: Boolean(sesi?.token),
      sengajaKeluar,
      masuk,
      keluar,
      selesaiKeluar,
    }),
    [sesi, sengajaKeluar, masuk, keluar, selesaiKeluar],
  );

  return <AuthContext.Provider value={nilai}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider');
  return ctx;
}
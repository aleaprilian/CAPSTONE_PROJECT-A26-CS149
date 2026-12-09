import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

const gaya = {
  success: { ikon: CircleCheck, kelas: 'border-emerald-200 bg-emerald-50 text-emerald-900', ikonKelas: 'text-emerald-600' },
  error: { ikon: CircleAlert, kelas: 'border-red-200 bg-red-50 text-red-900', ikonKelas: 'text-red-600' },
  info: { ikon: Info, kelas: 'border-blue-200 bg-blue-50 text-blue-900', ikonKelas: 'text-blue-600' },
};

export function ToastProvider({ children }) {
  const [daftar, setDaftar] = useState([]);
  const idRef = useRef(0);

  const tutup = useCallback((id) => setDaftar((d) => d.filter((t) => t.id !== id)), []);

  const tampilkan = useCallback(
    (tipe, pesan) => {
      const id = ++idRef.current;
      setDaftar((d) => [...d.slice(-3), { id, tipe, pesan }]);
      setTimeout(() => tutup(id), tipe === 'error' ? 6000 : 4000);
    },
    [tutup],
  );

  const toast = useMemo(
    () => ({
      sukses: (pesan) => tampilkan('success', pesan),
      gagal: (pesan) => tampilkan('error', pesan),
      info: (pesan) => tampilkan('info', pesan),
    }),
    [tampilkan],
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6"
        aria-live="polite"
        aria-atomic="false"
      >
        {daftar.map((t) => {
          const { ikon: Ikon, kelas, ikonKelas } = gaya[t.tipe];
          return (
            <div
              key={t.id}
              role={t.tipe === 'error' ? 'alert' : 'status'}
              className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ${kelas}`}
            >
              <Ikon size={18} className={`mt-0.5 shrink-0 ${ikonKelas}`} />
              <p className="flex-1 leading-snug">{t.pesan}</p>
              <button
                type="button"
                onClick={() => tutup(t.id)}
                className="rounded p-0.5 opacity-60 hover:opacity-100"
                aria-label="Tutup notifikasi"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast harus dipakai di dalam ToastProvider');
  return ctx;
}
import { useEffect, useRef, useState } from 'react';

const TINGGI = 260;
const TEPI = { atas: 28, kanan: 24, bawah: 30, kiri: 36 };
const WARNA_AKTUAL = '#2563eb';
const WARNA_PREDIKSI = '#d97706';

// Grafik garis SVG tanpa library tambahan. Garis utuh = aktual, garis putus-putus = prediksi AI.
export default function TrenPenjualanChart({ data }) {
  const wadah = useRef(null);
  const [lebar, setLebar] = useState(600);
  const [aktif, setAktif] = useState(null);

  // Ukur lebar wadah agar teks grafik tetap terbaca di ponsel.
  useEffect(() => {
    const pengamat = new ResizeObserver(([isi]) => setLebar(Math.max(isi.contentRect.width, 260)));
    pengamat.observe(wadah.current);
    return () => pengamat.disconnect();
  }, []);

  const nilai = (d) => d.aktual ?? d.prediksi;
  const maks = Math.max(4, Math.ceil(Math.max(...data.map(nilai)) / 4) * 4);
  const lebarPlot = lebar - TEPI.kiri - TEPI.kanan;
  const tinggiPlot = TINGGI - TEPI.atas - TEPI.bawah;
  const jarak = lebarPlot / (data.length - 1);
  const x = (i) => TEPI.kiri + jarak * i;
  const y = (v) => TEPI.atas + tinggiPlot * (1 - v / maks);
  const titik = data.map((d, i) => ({ ...d, x: x(i), y: y(nilai(d)), prakiraan: d.aktual === null }));

  const garis = (daftar) => daftar.map((t, i) => `${i ? 'L' : 'M'}${t.x},${t.y}`).join(' ');
  const jumlahAktual = titik.filter((t) => !t.prakiraan).length;
  const terpilih = aktif === null ? null : titik[aktif];
  const singkat = lebar < 460;
  // Jika titiknya banyak, label dan titik dijarangkan agar tidak bertumpuk.
  const langkah = Math.ceil(data.length / Math.max(1, Math.floor(lebarPlot / 44)));
  const padat = jarak < 20;

  return (
    <div ref={wadah} className="relative w-full">
      <svg width={lebar} height={TINGGI} role="img" aria-label="Grafik penjualan harian dalam pcs, aktual dan prediksi">
        {[0, 1, 2, 3, 4].map((n) => {
          const v = (maks / 4) * n;
          return (
            <g key={n}>
              <line x1={TEPI.kiri} x2={lebar - TEPI.kanan} y1={y(v)} y2={y(v)} stroke="#f1f5f9" />
              <text x={TEPI.kiri - 10} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#94a3b8">
                {v}
              </text>
            </g>
          );
        })}

        <path d={garis(titik.slice(0, jumlahAktual))} fill="none" stroke={WARNA_AKTUAL} strokeWidth="2" />
        {/* Garis prediksi disambung dari titik aktual terakhir */}
        <path
          d={garis(titik.slice(Math.max(jumlahAktual - 1, 0)))}
          fill="none"
          stroke={WARNA_PREDIKSI}
          strokeWidth="2"
          strokeDasharray="6 5"
        />

        {titik.map((t, i) => (
          <g key={t.hari}>
            <circle
              cx={t.x}
              cy={t.y}
              r={aktif === i ? 6 : padat ? 2.5 : 4.5}
              fill={t.prakiraan ? WARNA_PREDIKSI : WARNA_AKTUAL}
              stroke="#fff"
              strokeWidth="2"
            />
            <text x={t.x} y={TINGGI - 8} textAnchor="middle" fontSize="11" fill="#64748b">
              {(data.length - 1 - i) % langkah === 0 && (singkat && !/^\d/.test(t.hari) ? t.hari.slice(0, 3) : t.hari)}
            </text>
            {/* Area sentuh yang lebih lebar daripada titiknya */}
            <rect
              x={t.x - jarak / 2}
              y={0}
              width={jarak}
              height={TINGGI}
              fill="transparent"
              tabIndex={0}
              aria-label={`${t.hari}: ${nilai(t)} pcs (${t.prakiraan ? 'prediksi' : 'aktual'})`}
              onMouseEnter={() => setAktif(i)}
              onMouseLeave={() => setAktif(null)}
              onFocus={() => setAktif(i)}
              onBlur={() => setAktif(null)}
            />
          </g>
        ))}
      </svg>

      {terpilih && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white"
          style={{ left: Math.min(Math.max(terpilih.x, 60), lebar - 60), top: terpilih.y - 10 }}
        >
          {nilai(terpilih)} pcs · {terpilih.prakiraan ? 'Prediksi' : 'Aktual'}
        </div>
      )}
    </div>
  );
}
export function KepalaAuth({ judul, subjudul }) {
  return (
    <div className="mt-4 text-center">
      <h1 className="text-xl font-semibold text-slate-900 sm:text-[22px]">{judul}</h1>
      <p className="mt-2 text-sm text-slate-500">{subjudul}</p>
    </div>
  );
}

const warnaIkon = {
  biru: 'bg-blue-50 text-blue-600',
  kuning: 'bg-amber-50 text-amber-600',
  hijau: 'bg-emerald-50 text-emerald-600',
};

export function KartuInfo({ ikon: Ikon, warna = 'biru', judul, children }) {
  return (
    <li className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5">
      <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${warnaIkon[warna]}`}>
        <Ikon size={22} strokeWidth={1.8} />
      </div>
      <div>
        <h3 className="font-semibold text-slate-900">{judul}</h3>
        <p className="mt-1 text-sm leading-relaxed text-slate-500">{children}</p>
      </div>
    </li>
  );
}

export function KartuForm({ children, className = '' }) {
  return (
    <section
      className={`rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_18px_40px_-20px_rgba(37,99,235,0.25)] sm:p-9 ${className}`}
    >
      {children}
    </section>
  );
}

export const kelasInput =
  'h-12 w-full rounded-xl border bg-white pr-4 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/30';

export function PesanGalat({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs font-medium text-red-600">
      {children}
    </p>
  );
}
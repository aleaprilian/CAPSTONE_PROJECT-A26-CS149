import { Shirt } from 'lucide-react';

export default function ProductThumb({ foto, nama, sizeClass = 'h-8 w-8' }) {
  if (foto) {
    return <img src={foto} alt={nama} className={`${sizeClass} rounded-lg object-cover`} />;
  }
  return (
    <div
      className={`flex ${sizeClass} items-center justify-center rounded-lg bg-slate-200/70 text-slate-400`}
      aria-hidden="true"
    >
      <Shirt size={16} strokeWidth={1.8} />
    </div>
  );
}

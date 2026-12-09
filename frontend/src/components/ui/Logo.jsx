import { Link } from 'react-router-dom';

export default function Logo({ ukuran = 'text-[24px]', terang = false, subjudul = false, to = '/' }) {
  return (
    <Link to={to} className="flex flex-col leading-none" aria-label="RoyalStore, ke halaman katalog">
      <span className={`font-brand font-bold ${ukuran}`}>
        <span className={terang ? 'text-blue-400' : 'text-[#2563EB]'}>Royal</span>
        <span className={terang ? 'text-white' : 'text-[#0F172A]'}>Store</span>
      </span>
      {subjudul && <span className="mt-1 text-[11px] text-slate-500">Royal Thrift Store</span>}
    </Link>
  );
}
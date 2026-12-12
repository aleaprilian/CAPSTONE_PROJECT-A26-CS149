import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, Plus } from 'lucide-react';
import InputWaktuTransaksi from '../../components/admin/InputWaktuTransaksi.jsx';
import ItemPenjualan from '../../components/admin/ItemPenjualan.jsx';
import StatusBadge from '../../components/admin/StatusBadge.jsx';
import {
  DialogBelumDisimpan,
  DialogBerhasil,
  DialogKonfirmasiSimpan,
  DialogMenyimpan,
} from '../../components/ui/PopupSimpan.jsx';
import Spinner from '../../components/ui/Spinner.jsx';
import { UKURAN_OPSI } from '../../constants/produk.js';
import { KANAL_PENJUALAN } from '../../constants/transaksi.js';
import { useProducts } from '../../context/ProductContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useUnsavedGuard } from '../../hooks/useUnsavedGuard.js';
import * as mutationService from '../../services/mutationService.js';
import {
  cariPenjualan,
  dariInputWaktu,
  keInputWaktu,
  simpanPenjualan,
  ubahPenjualan,
} from '../../services/transaksiMock.js';
import { adaPerubahanTransaksi, hitungPerubahanTransaksi } from '../../utils/ringkasanTransaksi.js';

const PAKAI_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';

function normalisasiSatuTransaksi(item, idFallback) {
  if (!item) return null;
  const waktuRaw = item.waktu ?? item.waktu_transaksi ?? item.created_at ?? '';
  const waktuParsed = typeof waktuRaw === 'number' ? waktuRaw : Date.parse(waktuRaw) || Date.now();
  if (Array.isArray(item.items)) {
    return {
      ...item,
      id: item.id ?? idFallback,
      waktu: waktuParsed,
      kanal: item.kanal ?? item.channel ?? KANAL_PENJUALAN[0].nilai,
    };
  }
  const jumlah = Math.abs(Number(item.jumlah ?? item.qty ?? item.perubahan_stok ?? 1)) || 1;
  return {
    id: item.id ?? idFallback,
    waktu: waktuParsed,
    kanal: item.kanal ?? item.channel ?? KANAL_PENJUALAN[0].nilai,
    items: [
      {
        produkId: item.produkId ?? item.product_id ?? item.produk_id,
        nama: item.nama ?? item.nama_produk ?? 'Produk',
        kategori: item.kategori ?? item.nama_kategori ?? '-',
        warna: item.warna ?? '-',
        ukuran: item.ukuran ?? 'M',
        jumlah,
      },
    ],
  };
}

// Satu halaman untuk dua mode:
//   /admin/transaksi/catat       -> mode tambah (Catat Penjualan)
//   /admin/transaksi/:id/ubah    -> mode ubah (form yang sama, data transaksi terisi otomatis)
export default function CatatPenjualanPage() {
  const { id } = useParams();
  const modeUbah = Boolean(id);
  const { produk, memuat, galat, muat } = useProducts();

  const lokalAwal = modeUbah ? cariPenjualan(id) : null;
  const [transaksi, setTransaksi] = useState(lokalAwal);
  const [memuatTransaksi, setMemuatTransaksi] = useState(Boolean(modeUbah && !lokalAwal));

  useEffect(() => {
    if (!modeUbah) {
      setTransaksi(null);
      setMemuatTransaksi(false);
      return;
    }

    const dariMock = cariPenjualan(id);
    if (dariMock) {
      setTransaksi(dariMock);
      setMemuatTransaksi(false);
      return;
    }

    if (PAKAI_MOCK) {
      setTransaksi(null);
      setMemuatTransaksi(false);
      return;
    }

    let batal = false;
    setMemuatTransaksi(true);

    const cariDariService = async () => {
      try {
        const hasil = await mutationService.getMutations({ jenis: 'KELUAR' });
        const daftar = Array.isArray(hasil) ? hasil : hasil?.data ?? hasil?.mutations ?? hasil?.items ?? [];
        const ditemukan = daftar.find((item, idx) => String(item.id ?? `trx-${idx}`) === String(id));
        if (!batal) {
          setTransaksi(ditemukan ? normalisasiSatuTransaksi(ditemukan, id) : null);
        }
      } catch {
        if (!batal) setTransaksi(null);
      } finally {
        if (!batal) setMemuatTransaksi(false);
      }
    };

    cariDariService();
    return () => {
      batal = true;
    };
  }, [id, modeUbah]);

  const judul = modeUbah ? 'Ubah Penjualan' : 'Catat Penjualan';
  const sedangMemuat = memuat || memuatTransaksi;

  return (
    <div>
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
        <Link to="/admin/transaksi" className="text-slate-500 hover:text-blue-600">
          Transaksi
        </Link>
        <ChevronRight size={14} className="text-slate-400" aria-hidden="true" />
        <span className="font-semibold text-slate-800" aria-current="page">
          {judul}
        </span>
      </nav>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight">{judul}</h1>
      <p className="mt-1 text-sm text-slate-500">
        {modeUbah
          ? 'Perbarui data penjualan. Stok produk disesuaikan otomatis saat perubahan disimpan.'
          : 'Catat produk yang terjual agar jumlah stok berkurang otomatis secara real-time.'}
      </p>

      {sedangMemuat && (
        <p className="flex items-center justify-center gap-2 py-24 text-sm text-slate-500" role="status">
          <Spinner /> Memuat data transaksi...
        </p>
      )}

      {!sedangMemuat && galat && (
        <div role="alert" className="py-24 text-center">
          <p className="text-sm text-red-600">{galat}</p>
          <button
            type="button"
            onClick={muat}
            className="mt-4 h-10 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Coba lagi
          </button>
        </div>
      )}

      {!sedangMemuat && !galat && modeUbah && !transaksi && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
          <p className="text-sm font-semibold text-slate-800">Transaksi tidak ditemukan.</p>
          <p className="mt-1 text-sm text-slate-500">Transaksi mungkin sudah dihapus.</p>
          <Link
            to="/admin/transaksi"
            className="mt-5 inline-flex h-10 items-center rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Kembali ke Riwayat Transaksi
          </Link>
        </div>
      )}

      {!sedangMemuat && !galat && (!modeUbah || transaksi) && (
        <FormCatatPenjualan key={id ?? 'baru'} produk={produk} transaksi={transaksi} />
      )}
    </div>
  );
}

let urutKunci = 0;
const kunciBaru = () => `i${++urutKunci}`;
const kunciGrup = (p) => `${p.nama_produk}|${p.warna}`;
const itemKosong = () => ({ key: kunciBaru(), grup: '', produkId: null, jumlah: '1' });

// Sidik jari isian item: dipakai untuk mengetahui apakah form sudah diubah.
const sidikItem = (daftar) => daftar.map((i) => `${i.grup}|${i.produkId ?? ''}|${String(i.jumlah).trim()}`).join(';');
const awalKosong = () => ({
  sidik: sidikItem([itemKosong()]),
  kanal: KANAL_PENJUALAN[0].nilai,
  modeWaktu: 'otomatis',
  waktuManual: '',
});

function FormCatatPenjualan({ produk, transaksi }) {
  const { ubah, sinkronProduk } = useProducts();
  const toast = useToast();
  const navigate = useNavigate();
  const modeUbah = Boolean(transaksi);
  const mode = modeUbah ? 'ubah' : 'tambah';

  // Transaksi yang sudah tersimpan (mode ubah). Diperbarui setelah simpan berhasil.
  const [tersimpan, setTersimpan] = useState(transaksi);

  // Jumlah lama per produk (mode ubah) agar stoknya dianggap tersedia kembali saat validasi.
  const jumlahLama = useMemo(() => {
    const peta = new Map();
    tersimpan?.items.forEach((i) => peta.set(i.produkId, (peta.get(i.produkId) ?? 0) + i.jumlah));
    return peta;
  }, [tersimpan]);

  // Transaksi lama untuk ringkasan popup, dengan nama/warna/ukuran produk terkini.
  const lamaTampil = useMemo(
    () =>
      tersimpan && {
        ...tersimpan,
        items: tersimpan.items.map((i) => {
          const p = produk.find((x) => x.id === i.produkId);
          return { ...i, nama: p?.nama_produk ?? i.nama, warna: p?.warna ?? i.warna, ukuran: p?.ukuran ?? i.ukuran };
        }),
      },
    [tersimpan, produk],
  );

  const [items, setItems] = useState(() => {
    if (!transaksi) return [itemKosong()];
    return transaksi.items.map((i) => {
      const p = produk.find((x) => x.id === i.produkId);
      return p
        ? { key: kunciBaru(), grup: kunciGrup(p), produkId: p.id, jumlah: String(i.jumlah) }
        : {
            ...itemKosong(),
            jumlah: String(i.jumlah),
            catatan: `Produk "${i.nama ?? 'lama'}" (${i.ukuran}) sudah dihapus dari daftar produk. Pilih produk pengganti atau hapus item ini.`,
          };
    });
  });
  const [kanal, setKanal] = useState(transaksi?.kanal ?? KANAL_PENJUALAN[0].nilai);
  const [modeWaktu, setModeWaktu] = useState(modeUbah ? 'manual' : 'otomatis');
  const [waktuManual, setWaktuManual] = useState(modeUbah ? keInputWaktu(transaksi.waktu) : '');
  const [dicoba, setDicoba] = useState(false);
  const [memproses, setMemproses] = useState(false);
  const [galatSimpan, setGalatSimpan] = useState('');

  // Acuan untuk mendeteksi perubahan yang belum disimpan.
  const [awal, setAwal] = useState(() => ({ sidik: sidikItem(items), kanal, modeWaktu, waktuManual }));

  // Alur popup: Simpan -> popup konfirmasi -> popup loading -> popup berhasil.
  const [tahap, setTahap] = useState('tutup'); // tutup | konfirmasi | memuat | berhasil
  const [hasil, setHasil] = useState(null);
  const [tanyaKeluar, setTanyaKeluar] = useState(false);

  const adaIsian =
    sidikItem(items) !== awal.sidik ||
    kanal !== awal.kanal ||
    modeWaktu !== awal.modeWaktu ||
    (modeWaktu === 'manual' && waktuManual !== awal.waktuManual);
  useUnsavedGuard(adaIsian && tahap !== 'berhasil');

  const tersedia = (idProduk) => {
    const p = produk.find((x) => x.id === idProduk);
    return (p?.stok_pcs ?? 0) + (jumlahLama.get(idProduk) ?? 0);
  };

  // Produk dikelompokkan per nama + warna; ukuran dipilih terpisah.
  const grupList = useMemo(() => {
    const peta = new Map();
    produk.forEach((p) => {
      const k = kunciGrup(p);
      if (!peta.has(k)) peta.set(k, { kunci: k, nama: p.nama_produk, warna: p.warna, kategori: p.nama_kategori, varian: [] });
      peta.get(k).varian.push(p);
    });
    return [...peta.values()]
      .map((g) => ({
        ...g,
        varian: g.varian.sort((a, b) => UKURAN_OPSI.indexOf(a.ukuran) - UKURAN_OPSI.indexOf(b.ukuran)),
        sisa: g.varian.reduce((n, v) => n + v.stok_pcs + (jumlahLama.get(v.id) ?? 0), 0),
      }))
      .sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  }, [produk, jumlahLama]);

  // Total permintaan per produk (bila produk yang sama dipilih di dua blok, jumlahnya digabung).
  const diminta = new Map();
  items.forEach((i) => {
    const n = Number(i.jumlah);
    if (i.produkId && Number.isInteger(n) && n > 0) diminta.set(i.produkId, (diminta.get(i.produkId) ?? 0) + n);
  });

  // Selisih stok per produk: jumlah baru dikurangi jumlah lama (mode ubah).
  const selisih = new Map(diminta);
  jumlahLama.forEach((n, idProduk) => selisih.set(idProduk, (selisih.get(idProduk) ?? 0) - n));

  const periksaItem = (i) => {
    const g = {};
    const teks = String(i.jumlah).trim();
    const n = Number(teks);
    if (!i.grup) g.produk = 'Pilih produk yang terjual.';
    else if (!i.produkId) g.ukuran = 'Pilih ukuran.';
    if (!/^\d+$/.test(teks) || n < 1) g.jumlah = 'Jumlah harus bilangan bulat minimal 1.';
    else if (i.produkId) {
      const stok = tersedia(i.produkId);
      const total = diminta.get(i.produkId) ?? 0;
      if (stok === 0) g.jumlah = 'Stok habis. Pilih produk atau ukuran lain.';
      else if (total > stok)
        g.jumlah =
          total === n
            ? `Jumlah melebihi stok tersedia (${stok} pcs).`
            : `Total produk ini di transaksi (${total} pcs) melebihi stok tersedia (${stok} pcs).`;
    }
    return g;
  };

  const galatItem = items.map(periksaItem);
  // Galat stok langsung tampil; galat isian kosong baru tampil setelah tombol simpan ditekan.
  const galatTampil = galatItem.map((g) =>
    dicoba ? g : { jumlah: g.jumlah && !g.jumlah.startsWith('Jumlah harus') ? g.jumlah : undefined },
  );

  const sekarang = Date.now();
  const waktuMs = modeWaktu === 'otomatis' ? sekarang : dariInputWaktu(waktuManual);
  const galatWaktu =
    modeWaktu === 'manual' && Number.isNaN(waktuMs)
      ? 'Tanggal dan waktu wajib diisi.'
      : modeWaktu === 'manual' && waktuMs > sekarang + 60000
        ? 'Waktu transaksi tidak boleh melebihi waktu sekarang.'
        : '';

  const valid = items.length > 0 && galatItem.every((g) => Object.keys(g).length === 0) && !galatWaktu;

  const infoItem = (i) => {
    if (!i.produkId) return '';
    const stok = tersedia(i.produkId);
    const total = diminta.get(i.produkId) ?? 0;
    if (stok === 0 || total > stok) return '';
    return `Stok tersedia ${stok} pcs. Setelah disimpan jadi ${stok - total} pcs.`;
  };

  const ubahItem = (key, perubahan) => setItems((daftar) => daftar.map((i) => (i.key === key ? { ...i, ...perubahan, catatan: undefined } : i)));
  const hapusItem = (key) => setItems((daftar) => daftar.filter((i) => i.key !== key));
  const tambahItem = () => setItems((daftar) => [...daftar, itemKosong()]);

  const gantiModeWaktu = (mode) => {
    setModeWaktu(mode);
    if (mode === 'manual' && !waktuManual) setWaktuManual(keInputWaktu(Date.now()));
  };

  // Data transaksi dari isi form. Hanya dipanggil setelah form valid.
  const susunData = () => ({
    kanal,
    waktu: modeWaktu === 'otomatis' ? Date.now() : waktuMs,
    items: items.map((i) => {
      const p = produk.find((x) => x.id === i.produkId);
      return {
        produkId: p.id,
        nama: p.nama_produk,
        kategori: p.nama_kategori,
        warna: p.warna,
        ukuran: p.ukuran,
        jumlah: Number(i.jumlah),
      };
    }),
  });

  // Tombol Simpan: validasi dulu, lalu tampilkan popup konfirmasi (belum menyimpan apa pun).
  const kirim = (e) => {
    e.preventDefault();
    setDicoba(true);
    setGalatSimpan('');
    if (!valid || memproses) return;
    if (modeUbah && !adaPerubahanTransaksi(lamaTampil, { ...susunData(), waktu: waktuMs })) {
      toast.info('Belum ada perubahan untuk disimpan.');
      return;
    }
    setTahap('konfirmasi');
  };

  // Tombol "Ya, Simpan" di popup konfirmasi: loading -> berhasil (atau kembali ke form bila gagal).
  const simpanSekarang = async () => {
    setTahap('memuat');
    setMemproses(true);
    const diterapkan = [];

    try {
      const data = susunData();

      // Pada mode API live untuk pencatatan penjualan baru, gunakan endpoint atomik
      // POST /api/v1/mutations/sale per item agar stok terpotong atomik di Supabase
      // (anti-minus + sinkronisasi AI otomatis) tanpa pemotongan ganda.
      if (!PAKAI_MOCK && !modeUbah && typeof mutationService.recordSale === 'function') {
        for (const [idProduk, totalJumlah] of diminta) {
          const res = await mutationService.recordSale({
            product_id: idProduk,
            jumlah: totalJumlah,
            kanal,
          });
          sinkronProduk(res?.product);
        }
      } else {
        for (const [idProduk, beda] of selisih) {
          if (beda === 0) continue;
          const p = produk.find((x) => x.id === idProduk);
          if (!p) continue; // produk lama sudah dihapus: tidak ada stok yang perlu dikembalikan
          await ubah(idProduk, { ...p, stok_pcs: p.stok_pcs - beda });
          diterapkan.push(p);
        }

        if (modeUbah) {
          ubahPenjualan(tersimpan.id, data);
        } else {
          simpanPenjualan(data);
        }
      }

      // Stok akhir tiap produk yang terpengaruh, untuk ditampilkan di popup berhasil.
      const stokAkhir = [];
      selisih.forEach((beda, idProduk) => {
        const p = produk.find((x) => x.id === idProduk);
        if (beda !== 0 && p) stokAkhir.push({ id: idProduk, nama: p.nama_produk, ukuran: p.ukuran, sisa: p.stok_pcs - beda });
      });
      setHasil({
        jumlahProduk: data.items.length,
        pcs: data.items.reduce((n, i) => n + i.jumlah, 0),
        stokAkhir,
      });

      if (modeUbah) {
        // Perubahan sudah tersimpan: jadi acuan baru bila admin memilih "Tetap di Halaman".
        const waktuInput = keInputWaktu(data.waktu);
        setTersimpan({ ...tersimpan, ...data });
        setModeWaktu('manual');
        setWaktuManual(waktuInput);
        setAwal({ sidik: sidikItem(items), kanal, modeWaktu: 'manual', waktuManual: waktuInput });
      }
      setTahap('berhasil');
    } catch (err) {
      // Kembalikan stok yang sempat berubah agar data tetap konsisten.
      for (const p of diterapkan.reverse()) {
        try {
          await ubah(p.id, p);
        } catch {
          /* abaikan; galat utama tetap ditampilkan */
        }
      }
      const pesan = err.message || 'Penjualan gagal disimpan. Coba lagi.';
      setTahap('tutup');
      setGalatSimpan(pesan);
      toast.gagal(pesan);
    } finally {
      setMemproses(false);
    }
  };

  // Tombol kiri di popup berhasil: Ubah = tetap di halaman, Catat = form dikosongkan untuk penjualan berikutnya.
  const tutupBerhasil = () => {
    setTahap('tutup');
    if (!modeUbah) {
      setItems([itemKosong()]);
      setKanal(KANAL_PENJUALAN[0].nilai);
      setModeWaktu('otomatis');
      setWaktuManual('');
      setDicoba(false);
      setGalatSimpan('');
      setAwal(awalKosong());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Tombol Batal: kalau ada perubahan, tanya dulu lewat popup "Perubahan belum disimpan".
  const batal = () => {
    if (adaIsian) setTanyaKeluar(true);
    else navigate('/admin/transaksi');
  };

  const ringkasan =
    tahap === 'konfirmasi'
      ? hitungPerubahanTransaksi(
          modeUbah ? lamaTampil : null,
          { ...susunData(), waktu: waktuMs, waktuOtomatis: modeWaktu === 'otomatis' },
          produk,
          selisih,
        )
      : [];

  const popup = (
    <>
      <DialogKonfirmasiSimpan
        buka={tahap === 'konfirmasi'}
        mode={mode}
        judul={modeUbah ? 'Simpan perubahan transaksi?' : 'Simpan penjualan?'}
        deskripsi={
          modeUbah
            ? 'Periksa kembali ringkasan perubahan berikut. Stok produk akan disesuaikan otomatis.'
            : 'Periksa kembali data penjualan berikut. Stok produk akan berkurang otomatis.'
        }
        ringkasan={ringkasan}
        onPeriksa={() => setTahap('tutup')}
        onSimpan={simpanSekarang}
      />
      <DialogMenyimpan
        buka={tahap === 'memuat'}
        judul={modeUbah ? 'Menyimpan perubahan…' : 'Menyimpan penjualan…'}
      />
      <DialogBerhasil
        buka={tahap === 'berhasil'}
        mode={mode}
        judul={modeUbah ? 'Perubahan transaksi berhasil disimpan' : 'Penjualan berhasil disimpan'}
        deskripsi={
          modeUbah
            ? 'Transaksi sudah diperbarui dan stok produk sudah disesuaikan.'
            : `Penjualan ${hasil?.jumlahProduk ?? 0} produk (${hasil?.pcs ?? 0} pcs) sudah dicatat dan stok produk sudah dikurangi.`
        }
        labelTetap={modeUbah ? 'Tetap di Halaman' : 'Catat Penjualan Lagi'}
        labelLihat="Lihat Riwayat"
        onTetap={tutupBerhasil}
        onLihat={() => navigate('/admin/transaksi')}
      >
        {hasil?.stokAkhir.length > 0 && (
          <div className="mt-4">
            <p className="text-center text-xs font-semibold text-slate-500">Status stok sekarang</p>
            <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
              {hasil.stokAkhir.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <span className="min-w-0 break-words text-slate-700">
                    {s.nama} ({s.ukuran})
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="text-xs text-slate-500">sisa {s.sisa} pcs</span>
                    <StatusBadge stok={s.sisa} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </DialogBerhasil>
      <DialogBelumDisimpan
        buka={tanyaKeluar}
        onKeluar={() => {
          setTanyaKeluar(false);
          navigate('/admin/transaksi');
        }}
        onLanjut={() => setTanyaKeluar(false)}
      />
    </>
  );

  return (
    <>
      <form onSubmit={kirim} noValidate className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="text-xl font-bold">Detail Penjualan</h2>

        {produk.length === 0 ? (
          <p className="mt-5 text-sm text-slate-500">Belum ada produk. Tambahkan produk terlebih dahulu di halaman Produk.</p>
        ) : (
          <div className="mt-5 space-y-5">
            {items.map((item, idx) => (
              <ItemPenjualan
                key={item.key}
                nomor={idx + 1}
                item={item}
                grupList={grupList}
                tersedia={tersedia}
                info={infoItem(item)}
                galat={galatTampil[idx]}
                bisaHapus={items.length > 1}
                onUbah={(perubahan) => ubahItem(item.key, perubahan)}
                onHapus={() => hapusItem(item.key)}
              />
            ))}

            <button
              type="button"
              onClick={tambahItem}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 text-sm font-semibold text-blue-600 hover:border-blue-300 hover:bg-blue-100/60"
            >
              <Plus size={17} strokeWidth={2.2} /> Tambah Produk
            </button>

            <fieldset>
              <legend className="text-sm font-medium text-slate-700">Kanal Penjualan</legend>
              <div className="mt-2 flex flex-wrap gap-2.5">
                {KANAL_PENJUALAN.map((k) => (
                  <button
                    key={k.nilai}
                    type="button"
                    onClick={() => setKanal(k.nilai)}
                    aria-pressed={kanal === k.nilai}
                    className={`h-11 rounded-xl border px-5 text-sm font-medium transition-colors ${
                      kanal === k.nilai
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {k.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <InputWaktuTransaksi
              mode={modeWaktu}
              nilaiManual={waktuManual}
              onUbahMode={gantiModeWaktu}
              onUbahNilai={setWaktuManual}
              galat={galatWaktu}
              petunjukManual={modeUbah ? 'Waktu asli transaksi. Ubah bila perlu.' : undefined}
            />

            {galatSimpan && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {galatSimpan}
              </p>
            )}
            {dicoba && !valid && !galatSimpan && (
              <p role="alert" className="text-sm font-medium text-red-600">
                Periksa kembali isian yang ditandai merah.
              </p>
            )}

            <div className="mt-2 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-6">
              <button
                type="button"
                onClick={batal}
                disabled={memproses}
                className="h-12 rounded-xl border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={memproses}
                className="flex h-12 min-w-[150px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-70"
              >
                {memproses ? (
                  <>
                    <Spinner /> Menyimpan...
                  </>
                ) : modeUbah ? (
                  'Simpan Perubahan'
                ) : (
                  'Simpan Penjualan'
                )}
              </button>
            </div>
          </div>
        )}
      </form>
      {popup}
    </>
  );
}
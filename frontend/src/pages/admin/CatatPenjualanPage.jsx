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
import { KANAL_PENJUALAN, normalisasiKanal } from '../../constants/transaksi.js';
import { useKanalAktif } from '../../context/PengaturanContext.jsx';
import { useProducts } from '../../context/ProductContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useBahasa } from '../../i18n/index.js';
import { useUnsavedGuard } from '../../hooks/useUnsavedGuard.js';
import * as mutationService from '../../services/mutationService.js';
import {
  cariPenjualan,
  dariInputWaktu,
  keInputWaktu,
  simpanPenjualan,
  ubahPenjualan,
} from '../../services/transaksiMock.js';
import {
  buatKodeGrupTransaksi,
  cariTransaksiDalamDaftar,
  kelompokkanMutasiPenjualan,
} from '../../utils/grupTransaksi.js';
import { adaPerubahanTransaksi, hitungPerubahanTransaksi } from '../../utils/ringkasanTransaksi.js';

const PAKAI_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';

function normalisasiSatuTransaksi(item, idFallback) {
  if (!item) return null;
  const hasil = kelompokkanMutasiPenjualan([item]);
  if (hasil.length === 0) return null;
  const pertama = hasil[0];
  return {
    ...pertama,
    id: pertama.id ?? idFallback,
    kanal: pertama.kanal || KANAL_PENJUALAN[0].nilai,
  };
}

// Satu halaman untuk dua mode:
//   /admin/transaksi/catat       -> mode tambah (Catat Penjualan)
//   /admin/transaksi/:id/ubah    -> mode ubah (form yang sama, data transaksi terisi otomatis)
export default function CatatPenjualanPage() {
  const { id } = useParams();
  const modeUbah = Boolean(id);
  const { produk, memuat, galat, muat } = useProducts();
  const { t } = useBahasa();

  const lokalAwal = modeUbah && PAKAI_MOCK ? cariPenjualan(id) : null;
  const [transaksi, setTransaksi] = useState(lokalAwal);
  const [memuatTransaksi, setMemuatTransaksi] = useState(Boolean(modeUbah && !lokalAwal));

  useEffect(() => {
    if (!modeUbah) {
      setTransaksi(null);
      setMemuatTransaksi(false);
      return;
    }

    if (PAKAI_MOCK) {
      setTransaksi(cariPenjualan(id));
      setMemuatTransaksi(false);
      return;
    }

    let batal = false;
    setMemuatTransaksi(true);

    const cariDariService = async () => {
      try {
        const hasil = await mutationService.getMutations({ jenis: 'KELUAR', limit: 500 });
        const daftar = Array.isArray(hasil) ? hasil : hasil?.data ?? hasil?.mutations ?? hasil?.items ?? [];
        const terkelompok = kelompokkanMutasiPenjualan(daftar);
        const ditemukan = cariTransaksiDalamDaftar(terkelompok, id);
        if (ditemukan) {
          if (!batal) setTransaksi(ditemukan);
          return;
        }
      } catch {
        /* lanjut coba ambil langsung berdasarkan ID */
      }

      try {
        const satuan = await mutationService.getMutationById(id);
        if (!batal) {
          setTransaksi(satuan ? normalisasiSatuTransaksi(satuan, id) : null);
        }
      } catch {
        if (!batal) setTransaksi(null);
      } finally {
        if (!batal) setMemuatTransaksi(false);
      }
    };

    cariDariService().finally(() => {
      if (!batal) setMemuatTransaksi(false);
    });
    return () => {
      batal = true;
    };
  }, [id, modeUbah]);

  const judul = modeUbah ? t('Ubah Penjualan', 'Edit Sale') : t('Catat Penjualan', 'Record Sale');
  const sedangMemuat = memuat || memuatTransaksi;

  return (
    <div>
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
        <Link to="/admin/transaksi" className="text-slate-500 hover:text-blue-600">
          {t('Transaksi', 'Transactions')}
        </Link>
        <ChevronRight size={14} className="text-slate-400" aria-hidden="true" />
        <span className="font-semibold text-slate-800" aria-current="page">
          {judul}
        </span>
      </nav>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight">{judul}</h1>
      <p className="mt-1 text-sm text-slate-500">
        {modeUbah
          ? t(
              'Perbarui data penjualan. Stok produk disesuaikan otomatis saat perubahan disimpan.',
              'Update sales details. Product stock adjusts automatically when saved.',
            )
          : t(
              'Catat produk yang terjual agar jumlah stok berkurang otomatis secara real-time.',
              'Record sold products so stock quantities deduct automatically in real time.',
            )}
      </p>

      {sedangMemuat && (
        <p className="flex items-center justify-center gap-2 py-24 text-sm text-slate-500" role="status">
          <Spinner /> {t('Memuat data transaksi...', 'Loading transaction data...')}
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
            {t('Coba lagi', 'Try again')}
          </button>
        </div>
      )}

      {!sedangMemuat && !galat && modeUbah && !transaksi && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
          <p className="text-sm font-semibold text-slate-800">{t('Transaksi tidak ditemukan.', 'Transaction not found.')}</p>
          <p className="mt-1 text-sm text-slate-500">{t('Transaksi mungkin sudah dihapus.', 'This transaction may have been deleted.')}</p>
          <Link
            to="/admin/transaksi"
            className="mt-5 inline-flex h-10 items-center rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {t('Kembali ke Riwayat Transaksi', 'Back to Transaction History')}
          </Link>
        </div>
      )}

      {!sedangMemuat && !galat && (!modeUbah || transaksi) && (
        <FormCatatPenjualan key={id ?? 'baru'} routeId={id} produk={produk} transaksi={transaksi} />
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
const awalKosong = (kanalDefault = KANAL_PENJUALAN[0].nilai) => ({
  sidik: sidikItem([itemKosong()]),
  kanal: kanalDefault,
  modeWaktu: 'otomatis',
  waktuManual: '',
});

function FormCatatPenjualan({ routeId, produk, transaksi }) {
  const { ubah, sinkronProduk } = useProducts();
  const kanalAktif = useKanalAktif();
  const toast = useToast();
  const { t, labelKanal, labelUkuran } = useBahasa();
  const navigate = useNavigate();
  const modeUbah = Boolean(transaksi);
  const mode = modeUbah ? 'ubah' : 'tambah';

  // Pilihan kanal mengikuti daftar kanal aktif di halaman Profil; pada mode ubah,
  // tetap pertahankan kanal asli transaksi jika kanal tersebut sempat dihapus dari Profil.
  const opsiKanal = useMemo(() => {
    const dasar =
      Array.isArray(kanalAktif) && kanalAktif.length > 0
        ? kanalAktif.map((k) => normalisasiKanal(k))
        : KANAL_PENJUALAN.map((k) => k.nilai);
    const unik = [...new Set(dasar)];
    if (modeUbah && transaksi?.kanal) {
      const kanalTrx = normalisasiKanal(transaksi.kanal);
      if (!unik.some((k) => k.toLowerCase() === kanalTrx.toLowerCase())) {
        unik.push(kanalTrx);
      }
    }
    return unik;
  }, [kanalAktif, modeUbah, transaksi?.kanal]);
  const kanalDefault = opsiKanal[0] ?? KANAL_PENJUALAN[0].nilai;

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
            catatan: t(
              `Produk "${i.nama ?? 'lama'}" (${i.ukuran}) sudah dihapus dari daftar produk. Pilih produk pengganti atau hapus item ini.`,
              `Product "${i.nama ?? 'previous'}" (${i.ukuran}) has been removed from inventory. Choose a replacement or remove this item.`,
            ),
          };
    });
  });
  const [kanal, setKanal] = useState(
    transaksi?.kanal ? normalisasiKanal(transaksi.kanal) : kanalDefault,
  );
  const [modeWaktu, setModeWaktu] = useState(modeUbah ? 'manual' : 'otomatis');
  const [waktuManual, setWaktuManual] = useState(modeUbah ? keInputWaktu(transaksi.waktu) : '');
  const [dicoba, setDicoba] = useState(false);
  const [memproses, setMemproses] = useState(false);
  const [galatSimpan, setGalatSimpan] = useState('');

  // Acuan untuk mendeteksi perubahan yang belum disimpan.
  const [awal, setAwal] = useState(() => ({ sidik: sidikItem(items), kanal, modeWaktu, waktuManual }));

  // Jika daftar kanal aktif dari Profil diperbarui dan kanal terpilih dihapus (mode catat baru),
  // otomatis pindah ke kanal aktif pertama agar tidak mengirim kanal yang sudah dihapus.
  useEffect(() => {
    if (!modeUbah && opsiKanal.length > 0 && !opsiKanal.includes(kanal)) {
      setKanal(opsiKanal[0]);
      setAwal((a) => (a.kanal === kanal ? { ...a, kanal: opsiKanal[0] } : a));
    }
  }, [modeUbah, opsiKanal, kanal]);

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
    if (!i.grup) g.produk = t('Pilih produk yang terjual.', 'Select the sold product.');
    else if (!i.produkId) g.ukuran = t('Pilih ukuran.', 'Select a size.');
    if (!/^\d+$/.test(teks) || n < 1) g.jumlah = t('Jumlah harus bilangan bulat minimal 1.', 'Quantity must be a whole number of at least 1.');
    else if (i.produkId) {
      const stok = tersedia(i.produkId);
      const total = diminta.get(i.produkId) ?? 0;
      if (stok === 0) g.jumlah = t('Stok habis. Pilih produk atau ukuran lain.', 'Out of stock. Choose another product or size.');
      else if (total > stok)
        g.jumlah =
          total === n
            ? t(`Jumlah melebihi stok tersedia (${stok} pcs).`, `Quantity exceeds available stock (${stok} pcs).`)
            : t(
                `Total produk ini di transaksi (${total} pcs) melebihi stok tersedia (${stok} pcs).`,
                `Total quantity in this transaction (${total} pcs) exceeds available stock (${stok} pcs).`,
              );
    }
    return g;
  };

  const galatItem = items.map(periksaItem);
  // Galat stok langsung tampil; galat isian kosong baru tampil setelah tombol simpan ditekan.
  const galatTampil = galatItem.map((g) =>
    dicoba
      ? g
      : {
          jumlah:
            g.jumlah && !g.jumlah.startsWith('Jumlah harus') && !g.jumlah.startsWith('Quantity must')
              ? g.jumlah
              : undefined,
        },
  );

  const sekarang = Date.now();
  const waktuMs = modeWaktu === 'otomatis' ? sekarang : dariInputWaktu(waktuManual);
  const galatWaktu =
    modeWaktu === 'manual' && Number.isNaN(waktuMs)
      ? t('Tanggal dan waktu wajib diisi.', 'Date and time are required.')
      : modeWaktu === 'manual' && waktuMs > sekarang + 60000
        ? t('Waktu transaksi tidak boleh melebihi waktu sekarang.', 'Transaction time cannot be in the future.')
        : '';

  const valid = items.length > 0 && galatItem.every((g) => Object.keys(g).length === 0) && !galatWaktu;

  const infoItem = (i) => {
    if (!i.produkId) return '';
    const stok = tersedia(i.produkId);
    const total = diminta.get(i.produkId) ?? 0;
    if (stok === 0 || total > stok) return '';
    return t(
      `Stok tersedia ${stok} pcs. Setelah disimpan jadi ${stok - total} pcs.`,
      `Available stock: ${stok} pcs. Remaining after save: ${stok - total} pcs.`,
    );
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
      toast.info(t('Belum ada perubahan untuk disimpan.', 'No changes to save.'));
      return;
    }
    setTahap('konfirmasi');
  };

  // Tombol "Ya, Simpan" di popup konfirmasi: loading -> berhasil (atau kembali ke form bila gagal).
  const simpanSekarang = async () => {
    setTahap('memuat');
    setMemproses(true);
    const diterapkan = [];
    const createdMutationIds = [];

    try {
      const data = susunData();
      const waktuIso = new Date(data.waktu).toISOString();
      let savedGroupedMeta = null;

      // Pada mode API live, seluruh pencatatan & perubahan penjualan langsung memanggil
      // endpoint REST API backend agar stok diperbarui atomik di Supabase & sinkron ke AI.
      if (!PAKAI_MOCK && !modeUbah && typeof mutationService.recordSale === 'function') {
        const groupTag = buatKodeGrupTransaksi();
        for (const [idProduk, totalJumlah] of diminta) {
          const res = await mutationService.recordSale({
            product_id: idProduk,
            jumlah: totalJumlah,
            kanal,
            catatan: groupTag,
            waktu_transaksi: waktuIso,
          });
          if (res?.mutation?.id != null) createdMutationIds.push(res.mutation.id);
          if (res?.product) sinkronProduk(res.product);
        }
      } else if (!PAKAI_MOCK && modeUbah && typeof mutationService.updateMutation === 'function') {
        const groupTag = tersimpan?.groupTag || buatKodeGrupTransaksi();
        const existingRows = (tersimpan?.items ?? [])
          .filter((it) => it.mutationId != null)
          .map((it) => ({ mutationId: it.mutationId, produkId: it.produkId, jumlah: it.jumlah }));

        if (existingRows.length === 0 && tersimpan?.id != null) {
          existingRows.push({
            mutationId: tersimpan.id,
            produkId: tersimpan?.items?.[0]?.produkId,
            jumlah: tersimpan?.items?.[0]?.jumlah ?? 1,
          });
        }

        const targetEntries = [...diminta.entries()].map(([produkId, jumlah]) => ({ produkId, jumlah }));
        const sisaExisting = [...existingRows];
        const sisaTarget = [];
        const matchedUpdates = [];

        // 1. Pasangkan mutasi lama dengan produk yang sama terlebih dahulu
        for (const target of targetEntries) {
          const idx = sisaExisting.findIndex((row) => row.produkId === target.produkId);
          if (idx !== -1) {
            const [row] = sisaExisting.splice(idx, 1);
            matchedUpdates.push({ row, target, kurangStok: target.jumlah < row.jumlah });
          } else {
            sisaTarget.push(target);
          }
        }

        // Prioritaskan mempertahankan ID utama transaksi saat mendaur ulang baris mutasi tersisa
        sisaExisting.sort((a, b) =>
          String(a.mutationId) === String(tersimpan.id)
            ? -1
            : String(b.mutationId) === String(tersimpan.id)
              ? 1
              : Number(a.mutationId) - Number(b.mutationId),
        );

        // 2. Daur ulang mutasi lama tersisa untuk produk baru pengganti
        const reusedUpdates = [];
        while (sisaExisting.length > 0 && sisaTarget.length > 0) {
          reusedUpdates.push({ row: sisaExisting.shift(), target: sisaTarget.shift() });
        }

        const toDelete = sisaExisting;
        const toCreate = sisaTarget;
        const hasilMutasi = [];

        const sinkronHasilUpdate = (res) => {
          const affected = Array.isArray(res?.affected_products)
            ? res.affected_products
            : res?.product
              ? [res.product]
              : [];
          affected.forEach((p) => sinkronProduk(p));
        };

        // 3a. Hapus item yang dibuang terlebih dahulu agar stoknya langsung kembali
        for (const row of toDelete) {
          const res = await mutationService.deleteMutation(row.mutationId);
          if (res?.product) sinkronProduk(res.product);
        }

        // 3b. Perbarui item yang jumlahnya berkurang lebih dulu agar stok tambahan tersedia
        for (const { row, target } of matchedUpdates.filter((u) => u.kurangStok)) {
          const res = await mutationService.updateMutation(row.mutationId, {
            product_id: target.produkId,
            jumlah: target.jumlah,
            kanal,
            catatan: groupTag,
            waktu_transaksi: waktuIso,
          });
          sinkronHasilUpdate(res);
          hasilMutasi.push({ mutationId: res?.mutation?.id ?? row.mutationId, ...target });
        }

        // 3c. Perbarui item yang tetap / bertambah / berganti produk
        for (const { row, target } of [
          ...matchedUpdates.filter((u) => !u.kurangStok),
          ...reusedUpdates,
        ]) {
          const res = await mutationService.updateMutation(row.mutationId, {
            product_id: target.produkId,
            jumlah: target.jumlah,
            kanal,
            catatan: groupTag,
            waktu_transaksi: waktuIso,
          });
          sinkronHasilUpdate(res);
          hasilMutasi.push({ mutationId: res?.mutation?.id ?? row.mutationId, ...target });
        }

        // 3d. Catat produk tambahan baru dengan penanda grup transaksi yang sama
        for (const target of toCreate) {
          const res = await mutationService.recordSale({
            product_id: target.produkId,
            jumlah: target.jumlah,
            kanal,
            catatan: groupTag,
            waktu_transaksi: waktuIso,
          });
          if (res?.product) sinkronProduk(res.product);
          hasilMutasi.push({ mutationId: res?.mutation?.id ?? null, ...target });
        }

        hasilMutasi.sort((a, b) => Number(a.mutationId) - Number(b.mutationId));
        const savedItems = hasilMutasi.map((m) => {
          const p = produk.find((x) => x.id === m.produkId);
          return {
            mutationId: m.mutationId,
            produkId: m.produkId,
            nama: p?.nama_produk ?? 'Produk',
            kategori: p?.nama_kategori ?? '-',
            warna: p?.warna ?? '-',
            ukuran: p?.ukuran ?? 'M',
            jumlah: m.jumlah,
          };
        });
        const savedIds = savedItems.map((it) => it.mutationId).filter((v) => v != null);
        savedGroupedMeta = {
          id: savedIds[0] ?? tersimpan.id,
          groupTag,
          mutationIds: savedIds,
          items: savedItems,
        };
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
        const itemAcuan = savedGroupedMeta ? savedGroupedMeta.items : data.items;
        const formItemsAcuan = savedGroupedMeta
          ? itemAcuan.map((it) => {
              const p = produk.find((x) => x.id === it.produkId);
              return p
                ? { key: kunciBaru(), grup: kunciGrup(p), produkId: p.id, jumlah: String(it.jumlah) }
                : itemKosong();
            })
          : items;
        setTersimpan({
          ...tersimpan,
          ...data,
          ...(savedGroupedMeta ?? {}),
          items: itemAcuan,
        });
        if (formItemsAcuan !== items) setItems(formItemsAcuan);
        setModeWaktu('manual');
        setWaktuManual(waktuInput);
        setAwal({ sidik: sidikItem(formItemsAcuan), kanal, modeWaktu: 'manual', waktuManual: waktuInput });
      }
      setTahap('berhasil');
    } catch (err) {
      // Batalkan mutasi baru yang sempat terbuat sebagian saat mencatat penjualan multi-produk
      for (const mutId of createdMutationIds.reverse()) {
        try {
          const rb = await mutationService.deleteMutation(mutId);
          if (rb?.product) sinkronProduk(rb.product);
        } catch {
          /* abaikan; galat utama tetap ditampilkan */
        }
      }
      // Kembalikan stok yang sempat berubah pada mode mock agar data tetap konsisten.
      for (const p of diterapkan.reverse()) {
        try {
          await ubah(p.id, p);
        } catch {
          /* abaikan; galat utama tetap ditampilkan */
        }
      }
      const pesan = err.message || t('Penjualan gagal disimpan. Coba lagi.', 'Failed to save sale. Please try again.');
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
    if (modeUbah) {
      if (tersimpan?.id != null && routeId != null && String(tersimpan.id) !== String(routeId)) {
        navigate(`/admin/transaksi/${encodeURIComponent(tersimpan.id)}/ubah`, { replace: true });
      }
      return;
    }
    setItems([itemKosong()]);
    setKanal(kanalDefault);
    setModeWaktu('otomatis');
    setWaktuManual('');
    setDicoba(false);
    setGalatSimpan('');
    setAwal(awalKosong(kanalDefault));
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
        judul={modeUbah ? t('Simpan perubahan transaksi?', 'Save transaction changes?') : t('Simpan penjualan?', 'Save sale?')}
        deskripsi={
          modeUbah
            ? t(
                'Periksa kembali ringkasan perubahan berikut. Stok produk akan disesuaikan otomatis.',
                'Review the following changes. Product stock will adjust automatically.',
              )
            : t(
                'Periksa kembali data penjualan berikut. Stok produk akan berkurang otomatis.',
                'Review the following sale details. Product stock will deduct automatically.',
              )
        }
        ringkasan={ringkasan}
        onPeriksa={() => setTahap('tutup')}
        onSimpan={simpanSekarang}
      />
      <DialogMenyimpan
        buka={tahap === 'memuat'}
        judul={modeUbah ? t('Menyimpan perubahan…', 'Saving changes…') : t('Menyimpan penjualan…', 'Saving sale…')}
      />
      <DialogBerhasil
        buka={tahap === 'berhasil'}
        mode={mode}
        judul={modeUbah ? t('Perubahan transaksi berhasil disimpan', 'Transaction changes saved') : t('Penjualan berhasil disimpan', 'Sale saved successfully')}
        deskripsi={
          modeUbah
            ? t('Transaksi sudah diperbarui dan stok produk sudah disesuaikan.', 'The transaction has been updated and product stock adjusted.')
            : t(
                `Penjualan ${hasil?.jumlahProduk ?? 0} produk (${hasil?.pcs ?? 0} pcs) sudah dicatat dan stok produk sudah dikurangi.`,
                `Sale of ${hasil?.jumlahProduk ?? 0} ${hasil?.jumlahProduk === 1 ? 'item' : 'items'} (${hasil?.pcs ?? 0} pcs) recorded and stock updated.`,
              )
        }
        labelTetap={modeUbah ? t('Tetap di Halaman', 'Stay Here') : t('Catat Penjualan Lagi', 'Record Another Sale')}
        labelLihat={t('Lihat Riwayat', 'View History')}
        onTetap={tutupBerhasil}
        onLihat={() => navigate('/admin/transaksi')}
      >
        {hasil?.stokAkhir.length > 0 && (
          <div className="mt-4">
            <p className="text-center text-xs font-semibold text-slate-500">{t('Status stok sekarang', 'Updated stock status')}</p>
            <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
              {hasil.stokAkhir.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <span className="min-w-0 break-words text-slate-700">
                    {s.nama} ({labelUkuran(s.ukuran)})
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="text-xs text-slate-500">{t(`sisa ${s.sisa} pcs`, `${s.sisa} pcs left`)}</span>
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
        <h2 className="text-xl font-bold">{t('Detail Penjualan', 'Sale Details')}</h2>

        {produk.length === 0 ? (
          <p className="mt-5 text-sm text-slate-500">
            {t('Belum ada produk. Tambahkan produk terlebih dahulu di halaman Produk.', 'No products yet. Add a product first on the Products page.')}
          </p>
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
              <Plus size={17} strokeWidth={2.2} /> {t('Tambah Produk', 'Add Product')}
            </button>

            <fieldset>
              <legend className="text-sm font-medium text-slate-700">{t('Kanal Penjualan', 'Sales Channel')}</legend>
              <div className="mt-2 flex flex-wrap gap-2.5">
                {opsiKanal.map((namaKanal) => (
                  <button
                    key={namaKanal}
                    type="button"
                    onClick={() => setKanal(namaKanal)}
                    aria-pressed={kanal === namaKanal}
                    className={`h-11 rounded-xl border px-5 text-sm font-medium transition-colors ${
                      kanal === namaKanal
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {labelKanal(namaKanal)}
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
              petunjukManual={modeUbah ? t('Waktu asli transaksi. Ubah bila perlu.', 'Original transaction time. Edit if needed.') : undefined}
            />

            {galatSimpan && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {galatSimpan}
              </p>
            )}
            {dicoba && !valid && !galatSimpan && (
              <p role="alert" className="text-sm font-medium text-red-600">
                {t('Periksa kembali isian yang ditandai merah.', 'Please review the highlighted fields.')}
              </p>
            )}

            <div className="mt-2 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-6">
              <button
                type="button"
                onClick={batal}
                disabled={memproses}
                className="h-12 rounded-xl border border-slate-200 bg-white px-6 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {t('Batal', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={memproses}
                className="flex h-12 min-w-[150px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-70"
              >
                {memproses ? (
                  <>
                    <Spinner /> {t('Menyimpan...', 'Saving...')}
                  </>
                ) : modeUbah ? (
                  t('Simpan Perubahan', 'Save Changes')
                ) : (
                  t('Simpan Penjualan', 'Save Sale')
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
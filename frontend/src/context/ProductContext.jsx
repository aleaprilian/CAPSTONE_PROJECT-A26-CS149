import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as productService from '../services/productService.js';

const ProductContext = createContext(null);

// Satu sumber data produk untuk halaman admin dan katalog publik.
// Setiap perubahan dari admin langsung terlihat di katalog tanpa muat ulang.
export function ProductProvider({ children }) {
  const [produk, setProduk] = useState([]);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState('');

  const muat = useCallback(async () => {
    setMemuat(true);
    setGalat('');
    try {
      setProduk(await productService.getProducts());
    } catch (e) {
      setGalat(e.message);
    } finally {
      setMemuat(false);
    }
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  const tambah = useCallback(async (nilai) => {
    const baru = await productService.createProduct(nilai);
    setProduk((daftar) => [...daftar, baru]);
    return baru;
  }, []);

  const ubah = useCallback(async (id, nilai) => {
    const baru = await productService.updateProduct(id, nilai);
    setProduk((daftar) => daftar.map((p) => (p.id === id ? baru : p)));
    return baru;
  }, []);

  const hapus = useCallback(async (id) => {
    await productService.deleteProduct(id);
    setProduk((daftar) => daftar.filter((p) => p.id !== id));
  }, []);

  // Menyinkronkan perubahan stok lokal secara instan setelah transaksi keluar/masuk dicatat.
  const sinkronProduk = useCallback((produkTerbaru) => {
    if (!produkTerbaru?.id) return;
    setProduk((daftar) =>
      daftar.map((p) => (p.id === produkTerbaru.id ? { ...p, ...produkTerbaru } : p)),
    );
  }, []);

  const nilai = useMemo(
    () => ({ produk, memuat, galat, muat, tambah, ubah, hapus, sinkronProduk }),
    [produk, memuat, galat, muat, tambah, ubah, hapus, sinkronProduk],
  );

  return <ProductContext.Provider value={nilai}>{children}</ProductContext.Provider>;
}

export function useProducts() {
  const ctx = useContext(ProductContext);
  if (!ctx) throw new Error('useProducts harus dipakai di dalam ProductProvider');
  return ctx;
}
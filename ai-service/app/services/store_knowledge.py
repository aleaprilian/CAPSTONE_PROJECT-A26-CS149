from __future__ import annotations

# Pengetahuan FAQ Royal Thrift Store (tanpa informasi harga/keuntungan sesuai aturan privasi UMKM)
STORE_INFO_REPLY = (
    "Halo Kak! Berikut info lengkap mengenai **Royal Thrift Store**:\n"
    "- **Alamat Toko Fisik:** Pekanbaru, Riau (Google Maps: https://maps.app.goo.gl/n2mFEcZDXB4oPbD46)\n"
    "- **Jam Operasional:** Setiap hari pukul 10.00 – 21.00 WIB (toko offline & admin online).\n"
    "- **Kontak Resmi:** WhatsApp `+62 852-7196-8290` & Instagram `@royalstore522`.\n"
    "- **Produk:** Pakaian thrift wanita & unisex pilihan (Blouse, Cardigan, Kemeja, Dress, Rok, dan Celana) "
    "yang sudah melalui sortir kualitas, dicuci bersih, dan siap pakai.\n"
    "- **Ketersediaan:** Mayoritas koleksi thrift tersedia dalam jumlah terbatas per item. "
    "Stok di sistem kami selalu sinkron dengan toko.\n"
    "- **Retur / Penukaran:** Jika terdapat cacat tersembunyi yang belum diinfokan atau salah kirim, "
    "silakan sampaikan keluhan maksimal 1x24 jam setelah paket diterima."
)

ORDER_INFO_REPLY = (
    "Halo Kak! Cara pemesanan di **Royal Thrift Store** sangat mudah:\n"
    "1. Pastikan produk, warna, dan ukuran (`S`, `M`, `L`, `XL`, atau `Semua Ukuran`) masih berstatus **Tersedia** atau **Menipis**.\n"
    "2. Pemesanan dapat dilakukan melalui **Toko Offline** (Pekanbaru, Riau — https://maps.app.goo.gl/n2mFEcZDXB4oPbD46), "
    "**WhatsApp** (`+62 852-7196-8290`), atau DM **Instagram** (`@royalstore522`).\n"
    "3. Sebutkan nama produk, warna, dan ukuran yang diinginkan agar admin segera mengamankan stok.\n"
    "4. Pengiriman tersedia untuk dalam kota Pekanbaru maupun luar kota (seluruh Indonesia)."
)

GREETING_REPLY = (
    "Halo Kak! Selamat datang di **Royal Thrift Store**. "
    "Ada pakaian yang lagi dicari (seperti blouse, cardigan, kemeja, dress, rok, atau celana), "
    "atau mau cek ukuran dan stok yang masih tersedia? Kakak juga bisa kirim foto referensi pakaiannya ya!"
)

# Seed katalog awal selaras 100% dengan database/supabase_schema.sql (tanpa data harga/margin)
DEFAULT_SEED_PRODUCTS: list[dict] = [
    {
        "id": 1,
        "category_id": 1,
        "nama_kategori": "Blouse",
        "nama_produk": "Blouse Peplum Kerah",
        "warna": "Krem",
        "ukuran": "M",
        "stok_pcs": 2,
        "batas_menipis": 3,
        "foto_url": None,
    },
    {
        "id": 2,
        "category_id": 1,
        "nama_kategori": "Blouse",
        "nama_produk": "Blouse Satin Putih",
        "warna": "Putih",
        "ukuran": "L",
        "stok_pcs": 7,
        "batas_menipis": 3,
        "foto_url": None,
    },
    {
        "id": 3,
        "category_id": 1,
        "nama_kategori": "Blouse",
        "nama_produk": "Blouse Lengan Balon",
        "warna": "Putih",
        "ukuran": "L",
        "stok_pcs": 1,
        "batas_menipis": 3,
        "foto_url": None,
    },
    {
        "id": 4,
        "category_id": 3,
        "nama_kategori": "Kemeja",
        "nama_produk": "Kemeja Flanel Oversize",
        "warna": "Merah Kotak",
        "ukuran": "L",
        "stok_pcs": 1,
        "batas_menipis": 3,
        "foto_url": None,
    },
    {
        "id": 5,
        "category_id": 3,
        "nama_kategori": "Kemeja",
        "nama_produk": "Kemeja Kotak-kotak",
        "warna": "Biru Tua",
        "ukuran": "M",
        "stok_pcs": 8,
        "batas_menipis": 3,
        "foto_url": None,
    },
    {
        "id": 6,
        "category_id": 3,
        "nama_kategori": "Kemeja",
        "nama_produk": "Kemeja Kotak-kotak",
        "warna": "Hitam",
        "ukuran": "XL",
        "stok_pcs": 0,
        "batas_menipis": 3,
        "foto_url": None,
    },
    {
        "id": 7,
        "category_id": 4,
        "nama_kategori": "Dress",
        "nama_produk": "Dress Floral Midi",
        "warna": "Putih Motif",
        "ukuran": "M",
        "stok_pcs": 0,
        "batas_menipis": 3,
        "foto_url": None,
    },
    {
        "id": 8,
        "category_id": 4,
        "nama_kategori": "Dress",
        "nama_produk": "Dress Polos Midi",
        "warna": "Hitam",
        "ukuran": "S",
        "stok_pcs": 6,
        "batas_menipis": 3,
        "foto_url": None,
    },
    {
        "id": 9,
        "category_id": 2,
        "nama_kategori": "Cardigan",
        "nama_produk": "Cardigan Rajut",
        "warna": "Abu-abu",
        "ukuran": "Semua Ukuran",
        "stok_pcs": 0,
        "batas_menipis": 3,
        "foto_url": None,
    },
    {
        "id": 10,
        "category_id": 6,
        "nama_kategori": "Celana",
        "nama_produk": "Celana Jeans Highwaist",
        "warna": "Biru Denim",
        "ukuran": "L",
        "stok_pcs": 2,
        "batas_menipis": 3,
        "foto_url": None,
    },
    {
        "id": 11,
        "category_id": 5,
        "nama_kategori": "Rok",
        "nama_produk": "Rok Plisket",
        "warna": "Cokelat Muda",
        "ukuran": "S",
        "stok_pcs": 5,
        "batas_menipis": 3,
        "foto_url": None,
    },
]


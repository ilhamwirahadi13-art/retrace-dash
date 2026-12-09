# ShipAgain Hub

Bangun aplikasi Web Customer Service – Pengiriman Ulang Barang sesuai deskripsi dan mockup gambar terlampir:

1. **Role & Tampilan**:
   - Role switcher / navigasi untuk **Customer Service (CS)** dan **Tim Gudang**.
   - Tema UI profesional, bersih, bertema logistik (warna dominan biru, putih, abu-abu bersih, aksen status warna sesuai gambar).

2. **Dashboard CS**:
   - Kartu metrik: Total Request, Menunggu Diproses, Diproses, Dikirim, Kendala, Selesai.
   - Form Pembuatan Request Pengiriman Ulang: Data customer (nama, no HP, alamat pengiriman lengkap), No Pesanan / Resi awal, Alasan pengiriman ulang (dropdown: Ukuran salah, Barang rusak, Salah kirim produk, Barang kurang/hilang, dll.), Produk, Jumlah barang, Catatan tambahan.
   - Generate Nomor Tiket Otomatis (format: `RU-YYYYMMDD-XXX`).
   - Tabel monitoring request dengan filter status, pencarian (nomor tiket, pesanan, resi, nama customer), dan rentang tanggal.

3. **Dashboard Tim Gudang**:
   - Antarmuka khusus gudang untuk memproses permintaan pengiriman ulang.
   - Update status bertahap: Menunggu Diproses -> Sedang Diproses -> Siap Kirim -> Dikirim -> Selesai (atau status Kendala dengan input alasan kendala).
   - Input nomor resi pengiriman ulang baru saat status barang dikirim.

4. **Detail Request & Riwayat**:
   - Informasi lengkap customer & detail barang.
   - Timeline riwayat perubahan status (kapan diubah, status baru, dan siapa yang mengubah - CS atau Gudang).
   - Kolom catatan koordinasi internal antara CS dan Gudang.
   - Input & simpan nomor resi pengiriman ulang.

5. **Fitur Pendukung**:
   - Rekap data dan tombol Export/Download (CSV/Excel).
   - Notifikasi / badge status terkini.
   - Data dummy awal yang realistis sesuai referensi visual.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://retrace-dash.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/8897b41e-64df-40fc-9ece-4f091ed4b23a).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

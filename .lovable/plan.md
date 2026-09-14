# Web Customer Service – Pengiriman Ulang Barang

Aplikasi internal untuk mengelola request pengiriman ulang barang, dengan dua tampilan kerja: Customer Service dan Tim Gudang, mengikuti mockup terlampir (biru–putih–abu bersih, badge status berwarna).

## Halaman & Navigasi

Sidebar gelap di kiri + pemilih peran (CS / Gudang) di kanan atas. Berpindah peran mengubah menu dan hak aksi, data tetap sama.

- `/` — Dashboard CS: kartu metrik + tabel request
- `/cs/buat-request` — Form pembuatan request
- `/cs/request` — Daftar request CS (filter + pencarian + rentang tanggal)
- `/request/$ticket` — Detail request (dipakai kedua peran)
- `/gudang` — Dashboard Gudang: daftar request masuk + aksi Proses
- `/laporan` — Rekap data + Export CSV

## Dashboard CS

Enam kartu metrik: Total Request, Menunggu Diproses, Diproses, Dikirim, Kendala, Selesai.
Tabel: No. Tiket, Tanggal, Customer, No. Pesanan, Produk, Status (badge), Aksi (lihat detail).
Filter status, pencarian bebas (tiket / pesanan / resi / nama customer), dan rentang tanggal.

## Form Pembuatan Request

Nama customer, No. HP, alamat lengkap, No. Pesanan / resi awal, produk, jumlah, alasan pengiriman ulang (Ukuran salah, Barang rusak, Salah kirim produk, Barang kurang/hilang, Lainnya), catatan tambahan. Validasi wajib isi pada tiap kolom bertanda bintang.
Saat dikirim, nomor tiket dibuat otomatis dengan format `RU-YYYYMMDD-XXX` (urutan harian, 3 digit), status awal Menunggu Diproses, dan entri riwayat pertama tercatat atas nama CS.

## Dashboard Gudang

Tabel request masuk dengan tombol Proses/Lihat. Alur status bertahap:
Menunggu Diproses → Sedang Diproses → Siap Kirim → Dikirim → Selesai.
Tombol Kendala tersedia di tahap mana pun dan meminta alasan kendala; dari Kendala bisa dilanjutkan kembali. Saat status Dikirim, nomor resi pengiriman ulang wajib diisi.

## Detail Request

Tab: Informasi (data customer + detail pesanan), Proses & Riwayat (timeline: waktu, status baru, pelaku CS/Gudang), Resi & Pengiriman (input + simpan nomor resi), Catatan (catatan koordinasi internal CS–Gudang, tersimpan di riwayat tiket).

## Laporan

Rekap jumlah request per status dan per alasan, plus tombol Export CSV (terbuka di Excel) atas data yang sedang difilter.

## Catatan teknis

- Data disimpan di state aplikasi (React context + `localStorage`) dengan ±14 data dummy realistis sesuai mockup (RU-20250913-001 dst). Belum ada database/login — bisa ditambahkan nanti bila perlu multi-user nyata.
- Warna status, sidebar, dan aksen didefinisikan sebagai token desain di `src/styles.css`, dipakai lewat komponen badge.
- Export CSV dibuat di sisi browser, tanpa library tambahan.
- Notifikasi aksi memakai toast; badge angka pada menu Notifikasi mengikuti jumlah request yang butuh tindakan per peran.

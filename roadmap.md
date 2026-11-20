# Guide Book

- [x] Tampilkan panduan penggunaan dari pojok kiri atas halaman depan, mencakup alur utama dan setiap layanan

# Follow Up Dispatched

- [x] Tambahkan kartu dan alur request Customer Care dengan empat kategori, pengerjaan hanya oleh Dispatched, serta riwayat terfilter; uji sampai jawaban terlihat kembali di akun Customer Care.
- [x] Gabungkan semua kategori di Daftar Case; batasi kartu khusus ke Koordinator dan Dispatched tanpa mengubah tim pengerjaan.

# Edit Koordinator

- [x] Tambahkan edit data case Pengiriman Ulang, FU Customer, Heron & CCTV khusus Koordinator dengan verifikasi kata sandi dan pengujian akses

# Dokumentasi aplikasi

- [x] Buat PDF terperinci dengan gambar dan tujuh bagian dokumentasi; cantumkan tanggal Go Live resmi yang dikonfirmasi pengguna

# Responsive usability

- [x] Audit shared shell, login, main cards, tables, and forms on mobile/tablet/desktop
- [x] Implement responsive navigation and shared overflow controls
- [x] Improve key screens for touch targets and narrow widths
- [x] Verify mobile, tablet, and desktop previews

# Dashboard dan rekap

- [x] Samakan tampilan tabel Follow Up Case dan Heron & CCTV dengan tabel Pengiriman Ulang
- [x] Tambahkan unduh rekap Pengiriman Ulang berdasarkan rentang tanggal yang dipilih
- [x] Jadikan kartu status Follow Up Case dan Heron & CCTV sebagai filter yang sinkron dengan pilihan status

# Pengiriman Ulang

- [x] Pindahkan Kerjakan ke samping Unduh Magpie di dashboard Operasional
- [x] Sembunyikan Unduh Magpie di dashboard Customer Service

# Live chat

- [x] Tampilkan nama PIC manual sebagai pengirim di chat setiap case hingga selesai, termasuk pembaruan otomatis
- [x] Hilangkan akses chat manual dan logo live chat dari akun Dispatched/JNE tanpa menghentikan pembaruan otomatis ke Admin/CS
- [x] Tampilkan konfirmasi keberhasilan Update JNE manual dan massal

# Riwayat dan antrean Dispatched/JNE

- [x] Pisahkan Riwayat Saya per kartu Dispatched dan JNE dengan filter tanggal, pencarian, serta unduh rekap
- [x] Catat pemilik akun pengerjaan walau nama PIC diisi manual
- [x] Tampilkan jumlah tugas belum dikerjakan hanya untuk akun Dispatched dan JNE
- [x] Tampilkan hanya hasil scan Dispatched dan update JNE yang sudah disubmit oleh akun sendiri, bukan request masuk

# Penguncian case dan Provio Bot

- [x] Perbaiki case yang terkunci atas nama akun contoh yang tidak ada
- [x] Simpan identitas akun penerima case terpisah dari nama PIC manual
- [x] Tampilkan pertanyaan Provio Bot setelah Done dan chat sepi lima menit

# Notifikasi Admin

- [x] Munculkan tombol Assigned langsung di baris case baru pada tiap dashboard tanpa perlu membuka notifikasi
- [x] Hapus angka notifikasi kuning di baris atas akun Admin
- [x] Tetap tampilkan banner case baru dan tombol Assigned di tabel Pengiriman Ulang setelah angka kuning di baris atas dihapus
- [x] Case yang dihapus Koordinator tidak muncul lagi setelah sinkron (tombstone di cloud-sync)
- [x] Akun Koordinator tidak bisa buat case/request (tombol disembunyikan + halaman buat case dikunci)

# Urutan daftar case

- [x] Case selesai/Done hanya tampil di Riwayat Saya, bukan daftar case aktif

# Video CCTV

- [x] Verifikasi ukuran file sebelum jawaban disimpan; coba muat ulang saat sinkronisasi belum selesai dan bedakan gangguan sementara dari file hilang
- [x] Periksa lampiran baru saat sinkronisasi; jangan mulai rekap Drive saat penyimpanan CCTV terganggu dan laporkan file yang benar-benar hilang
- [x] Naikkan kapasitas unggahan dan gunakan unggahan bertahap dengan progres dan percobaan ulang
- [x] Uji daftar aktif, riwayat, dan unggahan video besar

# Detail case

- [x] Buka detail semua case tanpa kunci atau wajib Assigned, dengan hak pengerjaan dan chat tetap terpisah

# Follow Up Customer

- [x] Tambahkan ceklis dan konfirmasi tersinkron di seluruh dashboard dan Riwayat Saya
- [x] Warnai hijau dan tempatkan hasil Follow Up paling bawah; uji konfirmasi dan penyimpanan
- [x] Ceklis Follow Up dipindah ke kanan kolom tanggal/"Dibuat"; yang sudah FU tetap di tanggalnya (paling bawah) dan tiap tanggal menampilkan jumlah belum FU

- [x] Form Pengiriman Ulang: budget otomatis dari alasan, No. HP +62 (form & Unduh Magpie), kurir dikunci JNE
- [x] Ceklis Follow Up hanya di Riwayat Saya (dihapus dari semua daftar case); urutan daftar: paling mendekati SLA di atas, request baru di bawah
- [x] Unduh Magpie hanya untuk Admin Fulfillment; 3 ceklis Follow Up percobaan dikembalikan

# Dashboard Monitoring

- [x] Halaman /dashboard: KPI, tren, status, kategori, departemen & zone, performa CS, resolution time, priority, aktivitas, filter, perbandingan periode, ekspor Excel/PDF, akses per role

# Google Drive

- [x] Mulai cadangan CCTV saat jawaban tersimpan, tanpa menghapus video asli; batasi tujuan ke Drive Provio Customer Care
- [ ] Aktifkan dan verifikasi salinan di Drive Provio Customer Care — sambungan masih memakai akun Koordinat Tegal, penyambungan ulang belum disetujui
- [ ] Arsip otomatis Heron & CCTV setiap 14 hari: rekap, data lengkap, dan video terverifikasi sebelum menghapus riwayat/video dari Provio — terblokir: koneksi layanan otomatisasi Inngest ditolak; tidak ada jadwal atau penghapusan yang diaktifkan
- [x] Simpan rekap riwayat terfilter/per tanggal beserta file CCTV ke Drive bersama tim, dengan akses akun terverifikasi
- [ ] Uji rekap dan video masuk Drive tanpa mengubah case asli — perlu konfirmasi kata sandi akun oleh pengguna; tombol semua modul dan penolakan kata sandi salah sudah diuji

# Case terhapus pada pekerjaan terkait

- [x] Catat akun dan waktu penghapusan terverifikasi; tampilkan pada pekerjaan terkait dan riwayat penghapusan Koordinator; uji penghapusan dan penolakan sandi salah dengan akun percobaan

- [x] Sinkronkan penanda penghapusan tanpa mengembalikan request
- [x] Tampilkan keterangan kembalikan ke Admin pada Dispatched, Update JNE, dan riwayat hasil pekerjaan
- [x] Uji penanda case terhapus pada hasil scan yang masih menunggu Update JNE

# Riwayat dan rekap case terbaru

- [x] Selaraskan filter Done, status daftar dan rekap, pencarian lima layanan, serta pembacaan koleksi di atas 1.000 case
- [x] Verifikasi riwayat dan unduhan tiap layanan di ponsel dan desktop; cek pilihan rekap Drive tanpa menulis ke Drive tim

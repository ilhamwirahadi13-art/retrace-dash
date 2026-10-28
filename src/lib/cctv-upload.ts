export const CCTV_MAX_BYTES = 50 * 1024 * 1024;

export function validateCctvSize(size: number): string | null {
  return size > CCTV_MAX_BYTES ? "Ukuran video melebihi batas 50 MB." : null;
}

export function cctvUploadError(error: unknown): string {
  const detail = error && typeof error === "object" ? error as { message?: unknown; statusCode?: unknown; status?: unknown } : {};
  const message = typeof detail.message === "string" ? detail.message.toLowerCase() : "";
  const status = String(detail.statusCode ?? detail.status ?? "");
  if (status === "413" || /maximum allowed size|payload too large|exceeded.*size/.test(message)) {
    return "Penyimpanan menolak ukuran video. Batas unggahan adalah 50 MB.";
  }
  if (status === "401" || status === "403" || /row.level security|unauthorized|jwt|permission/.test(message)) {
    return "Video belum terunggah karena izin atau sesi akun tidak valid. Masuk kembali lalu coba lagi.";
  }
  if (/bucket.*not found/.test(message)) {
    return "Tempat penyimpanan CCTV tidak tersedia. Video belum terunggah.";
  }
  if (/mime|content.type|file type/.test(message)) {
    return "Format video ditolak penyimpanan. Coba simpan video sebagai MP4 lalu unggah kembali.";
  }
  if (/fetch|network|timeout|timed out|abort/.test(message)) {
    return "Koneksi terputus atau unggahan kehabisan waktu. File tetap dipilih; coba unggah kembali saat koneksi stabil.";
  }
  return "Video belum berhasil diunggah. File tetap dipilih; coba lagi. Kegagalan ini belum tentu karena ukuran video.";
}
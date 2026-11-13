export const CCTV_MAX_BYTES = 200 * 1024 * 1024;
export const CCTV_CHUNK_BYTES = 6 * 1024 * 1024;

export function validateCctvSize(size: number): string | null {
  return size > CCTV_MAX_BYTES ? "Ukuran video melebihi batas 200 MB." : null;
}

export function cctvUploadError(error: unknown): string {
  const detail = error && typeof error === "object" ? error as { message?: unknown; statusCode?: unknown; status?: unknown; originalResponse?: { getStatus?: () => number } } : {};
  const message = typeof detail.message === "string" ? detail.message.toLowerCase() : "";
  const status = String(detail.statusCode ?? detail.status ?? detail.originalResponse?.getStatus?.() ?? "");
  if (status === "413" || /maximum allowed size|payload too large|exceeded.*size/.test(message)) {
    return "Penyimpanan menolak ukuran video. Batas unggahan adalah 200 MB.";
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

/** Upload through a server-issued signed URL scoped to the case folder, with progress and retries. */
export async function uploadCctvVideo(file: File, path: string, onProgress: (percent: number) => void): Promise<void> {
  const validation = validateCctvSize(file.size);
  if (validation) throw new Error(validation);
  const { getCctvUploadUrl } = await import("./cctv.functions");
  const delays = [0, 1000, 3000, 5000];
  let lastError: unknown;
  for (const delay of delays) {
    if (delay) await new Promise((r) => setTimeout(r, delay));
    try {
      const { signedUrl } = await getCctvUploadUrl({ data: { path } });
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", signedUrl);
        xhr.setRequestHeader("Content-Type", file.type || "video/mp4");
        xhr.setRequestHeader("x-upsert", "true");
        xhr.upload.onprogress = (e) => onProgress(e.total ? Math.round(e.loaded / e.total * 100) : 0);
        xhr.onload = () => xhr.status < 300 ? resolve() : reject({ statusCode: String(xhr.status), message: xhr.responseText });
        xhr.onerror = () => reject(new TypeError("network error"));
        xhr.ontimeout = () => reject(new TypeError("timeout"));
        xhr.send(file);
      });
      return;
    } catch (e) {
      lastError = e;
      const status = String((e as { statusCode?: unknown })?.statusCode ?? "");
      if (status === "413" || status === "400") break;
    }
  }
  throw lastError;
}

export const CCTV_MAX_BYTES = 200 * 1024 * 1024;
export const CCTV_CHUNK_BYTES = 6 * 1024 * 1024;

export function validateCctvSize(size: number): string | null {
  if (size <= 0) return "File video kosong. Pilih rekaman CCTV yang bisa diputar.";
  return size > CCTV_MAX_BYTES ? "Ukuran video melebihi batas 200 MB." : null;
}

export function isStoredCctvSize(actual: number | undefined, expected: number): boolean {
  return actual === expected && expected > 0;
}

export function isCctvObjectMissing(error: { status?: number | undefined; statusCode?: string | undefined; code?: string | undefined } | null): boolean {
  return error?.code === "NoSuchKey" || error?.status === 404 || error?.statusCode === "404";
}

export function cctvUploadError(error: unknown): string {
  const detail = error && typeof error === "object" ? error as { message?: unknown; statusCode?: unknown; status?: unknown; originalResponse?: { getStatus?: () => number } } : {};
  const message = typeof detail.message === "string" ? detail.message.toLowerCase() : "";
  if (message.includes("cctv_storage_unconfirmed")) {
    return "Video belum terverifikasi di penyimpanan. Jawaban belum disimpan dan file tetap dipilih. Coba kirim lagi.";
  }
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
  const { getCctvUploadUrl, verifyCctvUpload } = await import("./cctv.functions");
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
        xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject({ statusCode: String(xhr.status), message: xhr.responseText });
        xhr.onerror = () => reject(new TypeError("network error"));
        xhr.ontimeout = () => reject(new TypeError("timeout"));
        xhr.send(file);
      });
      lastError = undefined;
      break;
    } catch (e) {
      lastError = e;
      const status = String((e as { statusCode?: unknown })?.statusCode ?? "");
      if (status === "413" || status === "400") break;
      continue;
    }
  }
  if (!lastError) {
    // A successful upload response alone does not confirm the object is complete.
    for (const delay of delays) {
      if (delay) await new Promise((r) => setTimeout(r, delay));
      const result = await verifyCctvUpload({ data: { path, size: file.size } }).catch(() => null);
      if (result?.verified) return;
    }
    throw new Error("CCTV_STORAGE_UNCONFIRMED");
  }
  throw lastError;
}

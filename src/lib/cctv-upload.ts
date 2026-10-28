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

/** Upload sliced blobs rather than buffering a whole video into memory. */
export async function uploadCctvVideo(file: File, path: string, onProgress: (percent: number) => void): Promise<void> {
  const validation = validateCctvSize(file.size);
  if (validation) throw new Error(validation);
  const [{ Upload }, { supabase }] = await Promise.all([
    import("tus-js-client"),
    import("@/integrations/supabase/client"),
  ]);
  const { data } = await supabase.auth.getSession();
  const headers: Record<string, string> = {
    apikey: import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"],
  };
  if (data.session?.access_token) headers["Authorization"] = `Bearer ${data.session.access_token}`;
  await new Promise<void>((resolve, reject) => {
    const upload = new Upload(file, {
      endpoint: `${import.meta.env["VITE_SUPABASE_URL"]}/storage/v1/upload/resumable`,
      headers,
      chunkSize: CCTV_CHUNK_BYTES,
      retryDelays: [0, 1000, 3000, 5000, 10000],
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      fingerprint: async () => ["cctv", path, file.size, file.lastModified].join("/"),
      metadata: { bucketName: "cctv-videos", objectName: path, contentType: file.type || "video/mp4", cacheControl: "3600" },
      onProgress: (sent, total) => onProgress(total ? Math.round(sent / total * 100) : 0),
      onError: reject,
      onSuccess: () => resolve(),
    });
    upload.findPreviousUploads().then((previous) => {
      if (previous[0]) upload.resumeFromPreviousUpload(previous[0]);
      upload.start();
    }).catch(reject);
  });
}
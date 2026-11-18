import { DRIVE_VIDEO_CHUNK, driveUploadPath } from "./drive-history";
import { CCTV_BACKUP_DRIVE_OWNER, cctvBackupFilename, isCctvBackupDestination } from "./cctv-backup";

export async function driveFetch(path: string, init?: RequestInit) {
  const key = process.env["GOOGLE_DRIVE_API_KEY"];
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!key || !apiKey) throw new Error("Google Drive belum terhubung.");
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${apiKey}`);
  headers.set("X-Connection-Api-Key", key);
  const response = await fetch(`https://connector-gateway.lovable.dev/google_drive${path}`, { ...init, headers });
  if (!response.ok && response.status !== 308) {
    const detail = await response.text();
    console.error(`Drive request failed [${response.status}]: ${detail}`);
    throw new Error(`Google Drive menolak penyimpanan (${response.status}). ${detail}`);
  }
  return response;
}

export async function createDriveFolder(name: string, parent?: string) {
  const response = await driveFetch("/drive/v3/files?fields=id", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, mimeType: "application/vnd.google-apps.folder", ...(parent ? { parents: [parent] } : {}) }) });
  return (await response.json() as { id: string }).id;
}

export async function uploadDriveCsv(folder: string, name: string, csv: string) {
  const boundary = `provio-${crypto.randomUUID()}`;
  const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: [folder] })}\r\n--${boundary}\r\nContent-Type: text/csv; charset=UTF-8\r\n\r\n${csv}\r\n--${boundary}--`;
  await driveFetch("/upload/drive/v3/files?uploadType=multipart&fields=id", { method: "POST", headers: { "Content-Type": `multipart/related; boundary=${boundary}` }, body });
}

type VideoJob = { accountId: string; path: string; upload: string; size: number; expires: number; folder?: string; name?: string; mime?: string; cctvBackup?: boolean };
async function signingKey() {
  const secret = process.env["GOOGLE_DRIVE_API_KEY"];
  if (!secret) throw new Error("Google Drive belum terhubung.");
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
export async function sealJob(job: VideoJob) {
  const body = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(job))));
  const signature = await crypto.subtle.sign("HMAC", await signingKey(), new TextEncoder().encode(body));
  return `${body}.${btoa(String.fromCharCode(...new Uint8Array(signature)))}`;
}
export async function readJob(token: string): Promise<VideoJob> {
  const [body, signature] = token.split(".");
  if (!body || !signature || !await crypto.subtle.verify("HMAC", await signingKey(), Uint8Array.from(atob(signature), c => c.charCodeAt(0)), new TextEncoder().encode(body))) throw new Error("Izin transfer tidak valid.");
  const job = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(body), c => c.charCodeAt(0)))) as VideoJob;
  if (job.expires < Date.now()) throw new Error("Izin transfer kedaluwarsa. Silakan mulai ulang.");
  if (job.upload) driveUploadPath(`https://www.googleapis.com${job.upload}`);
  return job;
}

export async function assertCctvBackupDrive() {
  const response = await driveFetch("/drive/v3/about?fields=user(emailAddress)");
  const { user } = await response.json() as { user?: { emailAddress?: string } };
  if (!isCctvBackupDestination(user?.emailAddress)) {
    throw new Error(`Cadangan belum dibuat. Hubungkan Google Drive ${CCTV_BACKUP_DRIVE_OWNER}.`);
  }
}

export async function startCctvBackupVideo(accountId: string, path: string) {
  await assertCctvBackupDrive();
  const folderName = "Provio Care - Cadangan CCTV";
  const lookup = async (q: string) => {
    const params = new URLSearchParams({ q: `trashed = false and ${q}`, fields: "files(id)", pageSize: "1" });
    const result = await driveFetch(`/drive/v3/files?${params}`);
    return ((await result.json()) as { files: { id: string }[] }).files[0]?.id;
  };
  const folder = await lookup(`'root' in parents and name = '${folderName}' and mimeType = 'application/vnd.google-apps.folder'`) ?? await createDriveFolder(folderName);
  const name = cctvBackupFilename(path);
  if (await lookup(`'${folder}' in parents and name = '${name}' and mimeType != 'application/vnd.google-apps.folder'`)) return { status: "done" as const };
  return { status: "ready" as const, ...await startVideo(accountId, folder, path, name, true) };
}

export async function startVideo(accountId: string, folder: string, path: string, name: string, cctvBackup = false) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const signed = await supabaseAdmin.storage.from("cctv-videos").createSignedUrl(path, 3600);
  if (signed.error || !signed.data) throw new Error("Video CCTV tidak dapat dibaca.");
  const head = await fetch(signed.data.signedUrl, { method: "HEAD" });
  const size = Number(head.headers.get("content-length"));
  if (!head.ok || !size) throw new Error("Ukuran video tidak dapat dibaca.");
  const mime = head.headers.get("content-type") || "application/octet-stream";
  const response = await driveFetch("/upload/drive/v3/files?uploadType=resumable&fields=id", { method: "POST", headers: { "Content-Type": "application/json", "X-Upload-Content-Type": mime, "X-Upload-Content-Length": String(size) }, body: JSON.stringify({ name, parents: [folder] }) });
  const location = response.headers.get("location");
  if (!location) throw new Error("Google Drive tidak memberikan alamat transfer video.");
  return { size, token: await sealJob({ accountId, path, upload: driveUploadPath(location), size, mime, cctvBackup, expires: Date.now() + 2 * 3600 * 1000 }) };
}

export async function transferVideo(token: string, offset: number) {
  const job = await readJob(token);
  if (!job.upload) throw new Error("Izin transfer tidak valid.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const account = await supabaseAdmin.from("app_accounts").select("id,position_name").eq("id", job.accountId).maybeSingle();
  if (!account.data || (job.cctvBackup && account.data.position_name !== "Admin Fulfillment")) throw new Error("Akun tidak tersedia.");
  if (offset >= job.size || offset % DRIVE_VIDEO_CHUNK !== 0) throw new Error("Posisi transfer tidak valid.");
  const end = Math.min(offset + DRIVE_VIDEO_CHUNK, job.size) - 1;
  const signed = await supabaseAdmin.storage.from("cctv-videos").createSignedUrl(job.path, 300);
  if (!signed.data || signed.error) throw new Error("Video tidak dapat dibaca.");
  const source = await fetch(signed.data.signedUrl, { headers: { Range: `bytes=${offset}-${end}` } });
  if (source.status !== 206 || source.headers.get("content-range") !== `bytes ${offset}-${end}/${job.size}`) { await source.body?.cancel(); throw new Error("Penyimpanan tidak mendukung pembacaan video bertahap."); }
  const bytes = await source.arrayBuffer();
  if (bytes.byteLength !== end - offset + 1) throw new Error("Bagian video belum lengkap; coba kembali.");
  try {
    const result = await driveFetch(job.upload, { method: "PUT", headers: { "Content-Type": job.mime || "application/octet-stream", "Content-Range": `bytes ${offset}-${end}/${job.size}` }, body: bytes });
    if (result.status !== 308) return { next: end + 1, done: true };
    const last = result.headers.get("range")?.match(/^bytes=0-(\d+)$/)?.[1];
    if (last === undefined || Number(last) + 1 !== end + 1 || end + 1 === job.size) throw new Error("Google Drive belum mengonfirmasi bagian video.");
    return { next: end + 1, done: false };
  } catch (error) {
    // A reply may be lost after Drive stored the chunk; query progress before retrying it.
    const status = await driveFetch(job.upload, { method: "PUT", headers: { "Content-Range": `bytes */${job.size}` }, body: new ArrayBuffer(0) });
    if (status.status !== 308) return { next: job.size, done: true };
    const last = status.headers.get("range")?.match(/bytes=0-(\d+)/)?.[1];
    const next = last ? Number(last) + 1 : 0;
    if (next >= end + 1 && next < job.size) return { next, done: false };
    throw error;
  }
}
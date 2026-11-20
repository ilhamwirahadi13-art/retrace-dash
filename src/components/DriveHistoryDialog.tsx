import { useId, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CloudUpload, ExternalLink, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useStore } from "@/lib/store";
import { saveHistoryToDrive, startDriveVideo, transferDriveVideo } from "@/lib/drive-history.functions";
import type { DriveModule } from "@/lib/drive-history";

export function DriveHistoryDialog({ module, ids, stamp }: { module: DriveModule; ids: string[]; stamp: string }) {
  const passwordId = useId();
  const { currentAccount } = useStore();
  const save = useServerFn(saveHistoryToDrive);
  const start = useServerFn(startDriveVideo);
  const transfer = useServerFn(transferDriveVideo);
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [missingVideos, setMissingVideos] = useState(0);
  const [url, setUrl] = useState("");
  const [jobs, setJobs] = useState<{ name: string; token: string }[]>([]);
  const [active, setActive] = useState<{ token: string; size: number; offset: number } | null>(null);
  const [index, setIndex] = useState(0);

  async function run(retry = false) {
    if (!currentAccount || busy) return;
    setBusy(true); setError("");
    let videos = jobs;
    let current = retry ? active : null;
    let i = retry ? index : 0;
    try {
      if (!retry) {
        setProgress("Menyimpan rekap…");
        const result = await save({ data: { email: currentAccount.email, password, module, ids, stamp } });
        setMissingVideos(result.missingVideos);
        setPassword(""); setUrl(result.folderUrl); videos = result.videos; setJobs(videos);
      }
      for (; i < videos.length; i++) {
        setIndex(i);
        const video = videos[i];
        if (!video) continue;
        if (!current) { const job = await start({ data: { token: video.token } }); current = { ...job, offset: 0 }; setActive(current); }
        while (current.offset < current.size) {
          setProgress(`Video ${i + 1}/${videos.length} · ${Math.floor(current.offset / current.size * 100)}% · ${video.name}`);
          let result: { next: number; done: boolean } | undefined;
          for (let attempt = 0; attempt < 3; attempt++) {
            try { result = await transfer({ data: { token: current.token, offset: current.offset } }); break; }
            catch (e) { if (attempt === 2) throw e; await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1))); }
          }
          if (!result) throw new Error("Transfer belum selesai.");
          current = { ...current, offset: result.next }; setActive(current);
          if (result.done && result.next !== current.size) throw new Error("Video belum lengkap.");
        }
        current = null; setActive(null); setIndex(i + 1);
      }
      setProgress(`Berhasil: ${ids.length} case dan ${videos.length} video tersimpan di Google Drive.`);
      setJobs([]);
    } catch (e) { setPassword(""); setProgress(""); setError(e instanceof Error ? e.message : "Penyimpanan gagal. Silakan coba kembali."); }
    finally { setBusy(false); }
  }
  return <>
    <Button variant="outline" size="sm" disabled={!ids.length || !currentAccount} onClick={() => { setOpen(true); setPassword(""); setError(""); setProgress(""); setUrl(""); setJobs([]); setActive(null); setIndex(0); setMissingVideos(0); }}>
      <CloudUpload className="size-4" /> Simpan ke Drive
    </Button>
    <Dialog open={open} onOpenChange={value => { if (!busy) { setOpen(value); setPassword(""); } }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Simpan Riwayat ke Google Drive</DialogTitle><DialogDescription>{ids.length} case{module === "heron" ? " beserta file video CCTV" : ""} · Folder Provio Care di Drive tim</DialogDescription></DialogHeader>
        {!url && <form onSubmit={e => { e.preventDefault(); void run(); }} className="space-y-3">
          <Label htmlFor={passwordId}>Konfirmasi kata sandi akun {currentAccount?.name}</Label>
          <Input id={passwordId} type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} disabled={busy} required />
          <Button type="submit" disabled={busy || !password}>{busy ? <LoaderCircle className="size-4 animate-spin" /> : <CloudUpload className="size-4" />} Simpan Rekap{module === "heron" ? " & Video" : ""}</Button>
        </form>}
        {progress && <p role="status" className="break-words text-sm">{progress}</p>}
        {error && <p role="alert" className="break-words text-sm text-destructive">{error}</p>}
        {missingVideos > 0 && <p role="status" className="break-words text-sm text-destructive">{missingVideos} video CCTV tidak disalin karena filenya tidak ditemukan di penyimpanan.</p>}
        {url && <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-4" /> Buka Folder Drive</a></Button>
          {error && jobs.length > 0 && <Button disabled={busy} onClick={() => void run(true)}>Coba Lagi Video</Button>}
        </div>}
      </DialogContent>
    </Dialog>
  </>;
}
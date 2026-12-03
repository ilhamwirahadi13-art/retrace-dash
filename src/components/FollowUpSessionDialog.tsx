import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { loginAccount } from "@/lib/accounts.functions";
import { FOLLOW_UP_SESSION_KEY } from "@/lib/follow-up-dispatched";
import { followUpSessionUsable } from "@/lib/follow-up-session";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function FollowUpSessionDialog({ open, onClose, onVerified }: {
  open: boolean;
  onClose: () => void;
  onVerified: (session: string) => Promise<void>;
}) {
  const { currentAccount } = useStore();
  const accountRef = useRef(currentAccount);
  accountRef.current = currentAccount;
  const login = useServerFn(loginAccount);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function verify() {
    if (busy || !currentAccount) return;
    if (!password) { setError("Kata sandi wajib diisi."); return; }
    const account = currentAccount;
    setBusy(true);
    setError("");
    try {
      const result = await login({ data: { email: account.email, password } });
      setPassword("");
      if (!result) throw new Error("Kata sandi salah. Silakan coba lagi.");
      if (result.account.id !== account.id || accountRef.current?.id !== account.id) {
        throw new Error("Akun aktif berubah. Batalkan dan masuk kembali dengan akun Anda.");
      }
      if (!followUpSessionUsable(result.followUpSession, account.id)) {
        throw new Error("Sesi belum bisa diperbarui. Periksa akses akun atau coba masuk kembali.");
      }
      sessionStorage.setItem(FOLLOW_UP_SESSION_KEY, result.followUpSession);
      await onVerified(result.followUpSession);
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Verifikasi gagal. Periksa koneksi dan coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={value => {
      if (!value && !busy) { setPassword(""); setError(""); onClose(); }
    }}>
      <DialogContent className="max-w-md" onEscapeKeyDown={event => { if (busy) event.preventDefault(); }} onPointerDownOutside={event => { if (busy) event.preventDefault(); }}>
        <DialogHeader>
          <DialogTitle>Verifikasi ulang akun</DialogTitle>
          <DialogDescription>Sesi pengiriman case telah berakhir. Isian case tetap tersimpan; masukkan kata sandi akun Anda untuk melanjutkan.</DialogDescription>
        </DialogHeader>
        <p className="break-all text-sm font-medium">{currentAccount?.email}</p>
        <div className="space-y-2">
          <Label htmlFor="follow-up-password">Kata sandi</Label>
          <Input id="follow-up-password" type="password" autoComplete="current-password" value={password} disabled={busy} onChange={event => setPassword(event.target.value)} onKeyDown={event => {
            if (event.key === "Enter") { event.preventDefault(); void verify(); }
          }} />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => { setPassword(""); setError(""); onClose(); }}>Batal</Button>
          <Button disabled={busy} onClick={() => void verify()}>{busy ? "Memeriksa..." : "Verifikasi & Kirim Case"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
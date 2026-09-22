import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Trash2, UserPlus, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDateTime } from "@/lib/format";
import { useStore } from "@/lib/store";
import { POSITIONS, type Position } from "@/lib/types";

export const Route = createFileRoute("/akun")({
  head: () => ({
    meta: [
      { title: "Kelola Akun — Pengiriman Ulang Barang" },
      {
        name: "description",
        content:
          "Buat dan kelola akun pengguna untuk posisi Customer Service, Admin Fulfillment, Dispatched, JNE, dan Koordinator pada aplikasi pengiriman ulang barang.",
      },
      { property: "og:title", content: "Kelola Akun — Pengiriman Ulang Barang" },
      {
        property: "og:description",
        content: "Buat akun Customer Service, Admin Fulfillment, Dispatched, JNE, dan Koordinator beserta hak aksesnya.",
      },
    ],
  }),
  component: AkunPage,
});

function AccountForm() {
  const { addAccount } = useStore();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [position, setPosition] = useState<Position>(POSITIONS[0]);
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (name.trim().length < 3) {
      toast.error("Nama minimal 3 karakter");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      toast.error("Email tidak valid");
      return;
    }
    if (password.trim().length < 6) {
      toast.error("Password minimal 6 karakter");
      return;
    }
    setSaving(true);
    try {
      await addAccount({
        name: name.trim(),
        email: email.trim(),
        password: password.trim(),
        position,
      });
      setName("");
      setEmail("");
      setPassword("");
      toast.success(`Akun ${position} berhasil dibuat dan bisa login di perangkat mana pun`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal membuat akun");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-3 rounded-xl border border-border bg-background p-5 md:grid-cols-2">
      <div className="md:col-span-2">
        <h2 className="text-sm font-semibold">Buat Akun Baru</h2>
        <p className="text-xs text-muted-foreground">
          Akun baru langsung dipakai sebagai pengguna aktif.
        </p>
      </div>
      <div>
        <Label htmlFor="nama-akun">Nama Lengkap *</Label>
        <Input
          id="nama-akun"
          className="mt-1.5"
          value={name}
          placeholder="Contoh: Rina Kusuma"
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="email-akun">Email *</Label>
        <Input
          id="email-akun"
          className="mt-1.5"
          value={email}
          placeholder="nama@perusahaan.id"
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="password-akun">Password</Label>
        <Input
          id="password-akun"
          className="mt-1.5"
          type="password"
          value={password}
          placeholder="Minimal 6 karakter (opsional)"
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="posisi-akun">Posisi *</Label>
        <Select value={position} onValueChange={(v) => setPosition(v as Position)}>
          <SelectTrigger id="posisi-akun" className="mt-1.5">
            <SelectValue placeholder="Pilih posisi" />
          </SelectTrigger>
          <SelectContent>
            {POSITIONS.map((p) => (
              <SelectItem key={p} value={p}>
                {p}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="md:col-span-2">
        <Button onClick={() => void submit()} disabled={saving}>
          <UserPlus className="size-4" />
          {saving ? "Menyimpan..." : "Simpan Akun"}
        </Button>
      </div>
    </div>
  );
}

function AccountList() {
  const { accounts, currentAccount, setCurrentAccountId, removeAccount } = useStore();

  return (
    <div className="rounded-xl border border-border bg-background p-5">
      <h2 className="mb-3 text-sm font-semibold">Daftar Akun</h2>
      {accounts.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada akun.</p>
      ) : (
        <ul className="divide-y divide-border">
          {accounts.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-medium">
                  {a.name}
                  {currentAccount?.id === a.id && (
                    <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-status-done-soft px-2 py-0.5 text-[11px] font-semibold text-status-done">
                      <CheckCircle2 className="size-3" /> Aktif
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {a.email} — {a.position} — dibuat {formatDateTime(a.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={currentAccount?.id === a.id}
                  onClick={() => {
                    setCurrentAccountId(a.id);
                    toast.success(`Masuk sebagai ${a.name}`);
                  }}
                >
                  Gunakan Akun
                </Button>
                <Button
                  size="icon"
                  variant="outline"
                  aria-label={`Hapus ${a.name}`}
                  onClick={() => {
                    removeAccount(a.id);
                    toast.success("Akun dihapus");
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AkunPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Kelola Akun</h1>
        <p className="text-sm text-muted-foreground">
          Buat akun untuk posisi Customer Service, Admin Fulfillment, Dispatched, JNE, dan Koordinator.
        </p>
      </div>

      <AccountForm />
      <AccountList />
    </div>
  );
}

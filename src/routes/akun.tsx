import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Trash2, UserPlus, CheckCircle2, KeyRound } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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
    <div className="grid gap-4 rounded-lg border border-border bg-background p-4 sm:p-5 md:grid-cols-2">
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
        <Button className="h-11 w-full sm:w-auto" onClick={() => void submit()} disabled={saving}>
          <UserPlus className="size-4" />
          {saving ? "Menyimpan..." : "Simpan Akun"}
        </Button>
      </div>
    </div>
  );
}

function ResetPasswordRow({ accountId, accountName }: { accountId: string; accountName: string }) {
  const { resetAccountPassword } = useStore();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (password.trim().length < 6) {
      toast.error("Kata sandi minimal 6 karakter");
      return;
    }
    setSaving(true);
    try {
      await resetAccountPassword(accountId, password.trim());
      toast.success(`Kata sandi ${accountName} berhasil diperbarui`);
      setOpen(false);
      setPassword("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui kata sandi");
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <Button
        size="icon"
        variant="outline"
        aria-label={`Reset kata sandi ${accountName}`}
        onClick={() => setOpen(true)}
      >
        <KeyRound className="size-4" />
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Input
        type="password"
        className="h-9 w-36 sm:w-44"
        placeholder="Kata sandi baru"
        value={password}
        autoFocus
        onChange={(e) => setPassword(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") void submit();
          if (e.key === "Escape") setOpen(false);
        }}
      />
      <Button size="sm" className="h-9" onClick={() => void submit()} disabled={saving}>
        {saving ? "..." : "Simpan"}
      </Button>
      <Button size="sm" variant="ghost" className="h-9" onClick={() => setOpen(false)}>
        Batal
      </Button>
    </div>
  );
}

function PositionSelect({ accountId, value }: { accountId: string; value: Position }) {
  const { updateAccountPosition } = useStore();
  const [saving, setSaving] = useState(false);

  return (
    <Select
      value={value}
      disabled={saving}
      onValueChange={(v) => {
        const position = v as Position;
        if (position === value) return;
        setSaving(true);
        void updateAccountPosition(accountId, position)
          .then(() => toast.success(`Posisi akun diubah menjadi ${position}`))
          .catch((err: unknown) =>
            toast.error(err instanceof Error ? err.message : "Gagal mengubah posisi akun"),
          )
          .finally(() => setSaving(false));
      }}
    >
      <SelectTrigger className="h-9 w-40 sm:w-48" aria-label="Ubah posisi akun">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {POSITIONS.map((p) => (
          <SelectItem key={p} value={p}>
            {p}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function AccountList() {
  const { accounts, currentAccount, removeAccount } = useStore();

  return (
    <div className="rounded-lg border border-border bg-background p-4 sm:p-5">
      <h2 className="mb-3 text-sm font-semibold">Daftar Akun</h2>
      {accounts.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada akun.</p>
      ) : (
        <ul className="divide-y divide-border">
          {accounts.map((a) => (
            <li key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">
                  {a.name}
                  {currentAccount?.id === a.id && (
                    <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-status-done-soft px-2 py-0.5 text-[11px] font-semibold text-status-done">
                      <CheckCircle2 className="size-3" /> Aktif
                    </span>
                  )}
                </p>
                <p className="break-words text-xs text-muted-foreground">
                  {a.email} — dibuat {formatDateTime(a.createdAt)}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <PositionSelect accountId={a.id} value={a.position} />
                <ResetPasswordRow accountId={a.id} accountName={a.name} />
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      size="icon"
                      variant="outline"
                      aria-label={`Hapus ${a.name}`}
                      disabled={currentAccount?.id === a.id}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Hapus akun {a.name}?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Akun {a.email} ({a.position}) akan dihapus permanen dan tidak bisa login
                        lagi. Tindakan ini tidak dapat dibatalkan.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Batal</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => {
                          void removeAccount(a.id)
                            .then(() => toast.success("Akun dihapus"))
                            .catch((err: unknown) =>
                              toast.error(
                                err instanceof Error ? err.message : "Gagal menghapus akun",
                              ),
                            );
                        }}
                      >
                        Ya, Hapus Akun
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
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

      <Tabs defaultValue="daftar">
        <TabsList>
          <TabsTrigger value="daftar">Daftar Akun</TabsTrigger>
          <TabsTrigger value="tambah">
            <UserPlus className="size-4" /> Tambah Akun Baru
          </TabsTrigger>
        </TabsList>
        <TabsContent value="daftar" className="mt-4">
          <AccountList />
        </TabsContent>
        <TabsContent value="tambah" className="mt-4">
          <AccountForm />
        </TabsContent>
      </Tabs>
    </div>
  );
}

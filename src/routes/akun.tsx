import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Trash2, UserPlus, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

function AccountForm({ position }: { position: Position }) {
  const { addAccount, setCurrentAccountId } = useStore();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  function submit() {
    if (name.trim().length < 3) {
      toast.error("Nama minimal 3 karakter");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      toast.error("Email tidak valid");
      return;
    }
    if (password.trim().length > 0 && password.trim().length < 6) {
      toast.error("Password minimal 6 karakter");
      return;
    }
    const acc = addAccount({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim() || undefined,
      password: password.trim() || undefined,
      position,
    });
    setCurrentAccountId(acc.id);
    setName("");
    setEmail("");
    setPhone("");
    setPassword("");
    toast.success(`Akun ${position} berhasil dibuat`);
  }

  return (
    <div className="grid gap-3 rounded-xl border border-border bg-background p-5 md:grid-cols-3">
      <div className="md:col-span-3">
        <h2 className="text-sm font-semibold">Buat Akun {position}</h2>
        <p className="text-xs text-muted-foreground">
          Akun baru langsung dipakai sebagai pengguna aktif.
        </p>
      </div>
      <div>
        <Label htmlFor={`nama-${position}`}>Nama Lengkap *</Label>
        <Input
          id={`nama-${position}`}
          className="mt-1.5"
          value={name}
          placeholder="Contoh: Rina Kusuma"
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor={`email-${position}`}>Email *</Label>
        <Input
          id={`email-${position}`}
          className="mt-1.5"
          value={email}
          placeholder="nama@perusahaan.id"
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor={`hp-${position}`}>No. HP</Label>
        <Input
          id={`hp-${position}`}
          className="mt-1.5"
          value={phone}
          placeholder="0812 3456 7890"
          onChange={(e) => setPhone(e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor={`password-${position}`}>Password</Label>
        <Input
          id={`password-${position}`}
          className="mt-1.5"
          type="password"
          value={password}
          placeholder="Minimal 6 karakter (opsional)"
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <div className="md:col-span-3">
        <Button onClick={submit}>
          <UserPlus className="size-4" />
          Simpan Akun
        </Button>
      </div>
    </div>
  );
}

function AccountList({ position }: { position: Position }) {
  const { accounts, currentAccount, setCurrentAccountId, removeAccount } = useStore();
  const rows = accounts.filter((a) => a.position === position);

  return (
    <div className="rounded-xl border border-border bg-background p-5">
      <h2 className="mb-3 text-sm font-semibold">Daftar Akun {position}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada akun untuk posisi ini.</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((a) => (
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
                  {a.email}
                  {a.phone ? ` — ${a.phone}` : ""} — dibuat {formatDateTime(a.createdAt)}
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

      <Tabs defaultValue={POSITIONS[0]}>
        <TabsList>
          {POSITIONS.map((p) => (
            <TabsTrigger key={p} value={p}>
              {p}
            </TabsTrigger>
          ))}
        </TabsList>
        {POSITIONS.map((p) => (
          <TabsContent key={p} value={p} className="mt-4 space-y-4">
            <AccountForm position={p} />
            <AccountList position={p} />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

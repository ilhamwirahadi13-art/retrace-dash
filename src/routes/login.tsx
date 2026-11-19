import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState } from "react";
import { LogIn } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandLogo } from "@/components/BrandLogo";
import { useStore } from "@/lib/store";
import { loginAccount } from "@/lib/accounts.functions";
import { CCTV_BACKUP_SESSION_KEY } from "@/lib/cctv-backup";
import { FOLLOW_UP_SESSION_KEY } from "@/lib/follow-up-dispatched";

export const DEFAULT_ACCOUNT_PASSWORD = "provio123";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Masuk Akun — Provio Care" },
      {
        name: "description",
        content: "Masuk ke Provio Care dengan email dan password akun Anda.",
      },
      { property: "og:title", content: "Masuk Akun — Provio Care" },
      {
        property: "og:description",
        content: "Masuk dengan email & password akun Provio Care Anda.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { signIn, refreshAccounts } = useStore();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    const value = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(value)) {
      toast.error("Email tidak valid");
      return;
    }
    if (!password) {
      toast.error("Password wajib diisi");
      return;
    }
    setLoading(true);
    try {
      const result = await loginAccount({ data: { email: value, password } });
      if (!result) {
        toast.error("Email atau password salah");
        return;
      }
      const { account: acc, cctvBackupSession, followUpSession } = result;
      signIn(acc);
      if (cctvBackupSession) sessionStorage.setItem(CCTV_BACKUP_SESSION_KEY, cctvBackupSession);
      if (followUpSession) sessionStorage.setItem(FOLLOW_UP_SESSION_KEY, followUpSession);
      void refreshAccounts();
      toast.success(`Selamat datang, ${acc.name} (${acc.position})`);
      navigate({ to: "/" });
    } catch {
      toast.error("Gagal masuk. Periksa koneksi internet Anda.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-3 py-6 sm:px-4 sm:py-12">
      <div className="w-full max-w-md rounded-lg border border-border bg-background p-5 shadow-sm sm:p-10">
        <BrandLogo className="mx-auto h-24 w-48 sm:h-32 sm:w-64" />
        <h1 className="mt-6 text-center text-2xl font-bold text-foreground">Masuk Akun</h1>
        <p className="mt-1 text-center text-sm text-muted-foreground">
          Provio — login dengan email &amp; password
        </p>
        <div className="mt-8 space-y-4">
          <div>
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
             className="mt-1.5 h-12 rounded-lg text-base"
              type="email"
              value={email}
              placeholder="nama@perusahaan.com"
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void submit();
              }}
            />
          </div>
          <div>
            <Label htmlFor="login-password">Password</Label>
            <Input
              id="login-password"
               className="mt-1.5 h-12 rounded-lg text-base"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void submit();
              }}
            />
          </div>
        </div>
        <Button
          className="mt-6 h-12 w-full rounded-lg text-base"
          disabled={loading}
          onClick={() => void submit()}
        >
          <LogIn className="size-4" />
          {loading ? "Memeriksa..." : "Masuk"}
        </Button>
        <p className="mt-4 text-center text-sm">
          <button
            type="button"
            className="font-medium text-primary hover:underline"
            onClick={() =>
              toast.info(
                `Akun lama memakai password default: ${DEFAULT_ACCOUNT_PASSWORD}. Hubungi Koordinator untuk reset.`,
              )
            }
          >
            {""}
          </button>
        </p>
        <p className="mt-3 text-center text-xs text-muted-foreground">
          Belum punya akun? Hubungi Koordinator yang bertugas
        </p>
        <p className="mt-2 text-center text-xs text-muted-foreground">{"\n"}</p>
      </div>
    </div>
  );
}

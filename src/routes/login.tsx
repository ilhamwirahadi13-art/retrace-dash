import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState } from "react";
import { LogIn } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandLogo } from "@/components/BrandLogo";
import { useStore } from "@/lib/store";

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
  const { accounts, setCurrentAccountId } = useStore();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  function submit() {
    const value = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(value)) {
      toast.error("Email tidak valid");
      return;
    }
    if (!password) {
      toast.error("Password wajib diisi");
      return;
    }
    const acc = accounts.find((a) => a.email.trim().toLowerCase() === value);
    if (!acc) {
      toast.error("Email belum terdaftar. Hubungi Koordinator yang bertugas.");
      return;
    }
    // Akun lama tanpa password memakai password default.
    const expected = acc.password ?? DEFAULT_ACCOUNT_PASSWORD;
    if (password !== expected) {
      toast.error("Password salah");
      return;
    }
    setCurrentAccountId(acc.id);
    toast.success(`Selamat datang, ${acc.name} (${acc.position})`);
    navigate({ to: "/" });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-background p-10 shadow-sm">
        <BrandLogo className="mx-auto h-24 w-56" />
        <h1 className="mt-6 text-center text-2xl font-bold text-foreground">Masuk Akun</h1>
        <p className="mt-1 text-center text-sm text-muted-foreground">
          Provio — login dengan email &amp; password
        </p>
        <div className="mt-8 space-y-4">
          <div>
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              className="mt-1.5 h-11 rounded-xl"
              type="email"
              value={email}
              placeholder="nama@perusahaan.com"
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
            />
          </div>
          <div>
            <Label htmlFor="login-password">Password</Label>
            <Input
              id="login-password"
              className="mt-1.5 h-11 rounded-xl"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
            />
          </div>
        </div>
        <Button className="mt-6 h-11 w-full rounded-xl text-base" onClick={submit}>
          <LogIn className="size-4" />
          Masuk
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
            Lupa sandi?
          </button>
        </p>
        <p className="mt-3 text-center text-xs text-muted-foreground">
          Belum punya akun? Hubungi Koordinator yang bertugas
        </p>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          Koordinator dapat membuat akun di{" "}
          <Link to="/akun" className="font-medium text-primary underline">
            Kelola Akun
          </Link>
        </p>
      </div>
    </div>
  );
}

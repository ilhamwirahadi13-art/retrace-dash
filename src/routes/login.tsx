import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState } from "react";
import { LogIn } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandLogo } from "@/components/BrandLogo";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Masuk — Provio Care" },
      {
        name: "description",
        content: "Masuk ke Provio Care dengan email akun Anda untuk mengakses layanan sesuai posisi.",
      },
      { property: "og:title", content: "Masuk — Provio Care" },
      {
        property: "og:description",
        content: "Masuk dengan email akun Provio Care Anda.",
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

  function submit() {
    const value = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(value)) {
      toast.error("Email tidak valid");
      return;
    }
    const acc = accounts.find((a) => a.email.trim().toLowerCase() === value);
    if (!acc) {
      toast.error("Email belum terdaftar. Buat akun dulu di Kelola Akun.");
      return;
    }
    setCurrentAccountId(acc.id);
    toast.success(`Selamat datang, ${acc.name} (${acc.position})`);
    navigate({ to: "/" });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-background p-8 shadow-sm">
        <BrandLogo className="mx-auto h-24 w-56" />
        <h1 className="mt-6 text-center text-2xl font-bold text-foreground">Masuk</h1>
        <p className="mt-1 text-center text-sm text-muted-foreground">
          Gunakan email akun Provio Care Anda.
        </p>
        <div className="mt-6">
          <Label htmlFor="login-email">Email</Label>
          <Input
            id="login-email"
            className="mt-1.5"
            type="email"
            value={email}
            placeholder="nama@provio.id"
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
            }}
          />
        </div>
        <Button className="mt-5 w-full" onClick={submit}>
          <LogIn className="size-4" />
          Masuk
        </Button>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Belum punya akun?{" "}
          <Link to="/akun" className="font-medium text-primary underline">
            Buat di Kelola Akun
          </Link>
        </p>
      </div>
    </div>
  );
}

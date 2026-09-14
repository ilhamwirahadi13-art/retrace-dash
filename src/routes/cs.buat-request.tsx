import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PackagePlus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useStore } from "@/lib/store";
import { REASONS } from "@/lib/types";

export const Route = createFileRoute("/cs/buat-request")({
  head: () => ({
    meta: [
      { title: "Buat Request Pengiriman Ulang" },
      {
        name: "description",
        content:
          "Form pembuatan request pengiriman ulang barang dengan nomor tiket otomatis berformat RU-YYYYMMDD-XXX.",
      },
      { property: "og:title", content: "Buat Request Pengiriman Ulang" },
      {
        property: "og:description",
        content: "Input data customer, pesanan, produk, dan alasan pengiriman ulang.",
      },
    ],
  }),
  component: CreateRequest,
});

const schema = z.object({
  customerName: z.string().trim().min(3, "Nama customer minimal 3 karakter").max(100),
  phone: z
    .string()
    .trim()
    .min(8, "Nomor HP tidak valid")
    .max(20)
    .regex(/^[0-9+\-\s]+$/, "Nomor HP hanya boleh angka"),
  address: z.string().trim().min(10, "Alamat pengiriman terlalu pendek").max(300),
  orderNo: z.string().trim().min(3, "Nomor pesanan / resi wajib diisi").max(60),
  product: z.string().trim().min(2, "Produk wajib diisi").max(100),
  qty: z.coerce.number().int().min(1, "Jumlah minimal 1").max(999),
  reason: z.string().min(1, "Alasan wajib dipilih"),
  note: z.string().trim().max(500).optional(),
});

const initial = {
  customerName: "",
  phone: "",
  address: "",
  orderNo: "",
  product: "",
  qty: "1",
  reason: "",
  note: "",
};

function CreateRequest() {
  const { createRequest } = useStore();
  const navigate = useNavigate();
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const set = (key: keyof typeof initial, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0])] = issue.message;
      setErrors(next);
      toast.error("Periksa kembali isian form");
      return;
    }
    setErrors({});
    const data = parsed.data;
    const ticket = createRequest({
      customerName: data.customerName,
      phone: data.phone,
      address: data.address,
      orderNo: data.orderNo,
      product: data.product,
      qty: data.qty,
      reason: data.reason,
      note: data.note ?? "",
    });
    toast.success(`Request dibuat dengan nomor tiket ${ticket}`);
    setForm(initial);
    navigate({ to: "/request/$ticket", params: { ticket } });
  };

  const err = (k: string) =>
    errors[k] ? <p className="mt-1 text-xs text-destructive">{errors[k]}</p> : null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Form Pembuatan Request</h1>
        <p className="text-sm text-muted-foreground">
          Nomor tiket dibuat otomatis dengan format RU-YYYYMMDD-XXX setelah request dikirim.
        </p>
      </div>

      <form
        onSubmit={submit}
        className="space-y-5 rounded-xl border border-border bg-background p-5"
      >
        <div className="flex items-center gap-2 text-brand">
          <PackagePlus className="size-5" />
          <h2 className="text-base font-semibold text-foreground">Data Request</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <Label htmlFor="customerName">Nama Customer *</Label>
            <Input
              id="customerName"
              className="mt-1.5"
              placeholder="Masukkan nama customer"
              value={form.customerName}
              onChange={(e) => set("customerName", e.target.value)}
            />
            {err("customerName")}
          </div>
          <div>
            <Label htmlFor="phone">No. HP *</Label>
            <Input
              id="phone"
              className="mt-1.5"
              placeholder="08xx xxxx xxxx"
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
            />
            {err("phone")}
          </div>
          <div>
            <Label htmlFor="orderNo">Nomor Pesanan / Resi Awal *</Label>
            <Input
              id="orderNo"
              className="mt-1.5"
              placeholder="#INV123456"
              value={form.orderNo}
              onChange={(e) => set("orderNo", e.target.value)}
            />
            {err("orderNo")}
          </div>
        </div>

        <div>
          <Label htmlFor="address">Alamat Pengiriman *</Label>
          <Textarea
            id="address"
            className="mt-1.5"
            rows={3}
            placeholder="Masukkan alamat lengkap beserta kota dan kode pos"
            value={form.address}
            onChange={(e) => set("address", e.target.value)}
          />
          {err("address")}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <Label htmlFor="product">Produk *</Label>
            <Input
              id="product"
              className="mt-1.5"
              placeholder="Nama produk / varian"
              value={form.product}
              onChange={(e) => set("product", e.target.value)}
            />
            {err("product")}
          </div>
          <div>
            <Label htmlFor="qty">Jumlah *</Label>
            <Input
              id="qty"
              type="number"
              min={1}
              className="mt-1.5"
              value={form.qty}
              onChange={(e) => set("qty", e.target.value)}
            />
            {err("qty")}
          </div>
          <div>
            <Label>Alasan Pengiriman Ulang *</Label>
            <Select value={form.reason} onValueChange={(v) => set("reason", v)}>
              <SelectTrigger className="mt-1.5 w-full">
                <SelectValue placeholder="Pilih alasan" />
              </SelectTrigger>
              <SelectContent>
                {REASONS.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {err("reason")}
          </div>
        </div>

        <div>
          <Label htmlFor="note">Keterangan Tambahan</Label>
          <Textarea
            id="note"
            className="mt-1.5"
            rows={3}
            placeholder="Masukkan keterangan tambahan..."
            value={form.note}
            onChange={(e) => set("note", e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setForm(initial)}>
            Batal
          </Button>
          <Button type="submit">Kirim Request</Button>
        </div>
      </form>
    </div>
  );
}

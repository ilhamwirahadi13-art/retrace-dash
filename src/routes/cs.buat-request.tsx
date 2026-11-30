import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { PackagePlus, Plus, X } from "lucide-react";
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
import { citiesOf, districtsOf, PROVINCES } from "@/lib/regions";
import { PRIORITIES } from "@/lib/types";
import { useStore } from "@/lib/store";
import {
  autoAwb,
  BUDGET_TYPES,
  budgetForReason,
  formatPhone62,
  LOCKED_COURIER,
  ORDER_TYPES,
  RESHIP_REASONS,
  WAREHOUSES,
} from "@/lib/types";

export const Route = createFileRoute("/cs/buat-request")({
  head: () => ({
    meta: [
      { title: "Buat Request Pengiriman Ulang" },
      {
        name: "description",
        content:
          "Form pembuatan request pengiriman ulang barang: tipe pesanan, warehouse, data pembeli, alamat, kurir, SKU, dan budget.",
      },
      { property: "og:title", content: "Buat Request Pengiriman Ulang" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      {
        property: "og:description",
        content: "Input data pesanan, pembeli, pengiriman, SKU, dan budget untuk pengiriman ulang.",
      },
    ],
  }),
  component: CreateRequest,
});

const base = z.object({
  agentName: z.string().trim().min(2, "Nama agent wajib diisi").max(60),
  priority: z.enum(["Urgent", "Medium", "Low"], { message: "Priority wajib dipilih" }),
  reshipReason: z.string().min(1, "Pengiriman ulang karena apa wajib dipilih"),
  complaintLink: z
    .string()
    .trim()
    .min(1, "Link bukti komplain wajib diisi")
    .url("Gunakan link lengkap, contoh https://drive.google.com/..."),
  orderType: z.string().min(1, "Tipe pesanan wajib dipilih"),
  warehouse: z.string().min(1, "Warehouse wajib dipilih"),
  poNumber: z.string().trim().min(2, "PO Number wajib diisi").max(60),
  customerName: z.string().trim().min(3, "Nama pembeli minimal 3 karakter").max(100),
  phone: z
    .string()
    .trim()
    .regex(/^\+62[1-9][0-9]{7,12}$/, "Nomor HP harus diawali +62, contoh +6281234567890"),
  email: z.string().trim().email("Format email tidak valid").max(120),
  address: z.string().trim().min(10, "Alamat pengiriman terlalu pendek").max(300),
  province: z.string().min(1, "Provinsi wajib dipilih"),
  city: z.string().min(1, "Kota/Kabupaten wajib dipilih"),
  district: z.string().min(1, "Kecamatan wajib dipilih"),
  postalCode: z
    .string()
    .trim()
    .regex(/^[0-9]{5}$/, "Kode pos harus 5 digit angka"),
  courier: z.string().min(1, "Kurir wajib dipilih"),
  sku: z.string().trim().min(2, "SKU wajib diisi").max(600),
  erpCode: z.string().trim().min(2, "ERP Code wajib diisi").max(600),
  qty: z.coerce.number().int().min(1, "QTY minimal 1").max(999),
  budgetType: z.string().trim().max(60).optional(),
  budgetCode: z.string().trim().max(60).optional(),
  note: z.string().trim().max(300, "Note maksimal 300 karakter").optional(),
});

const schema = base.superRefine((v, ctx) => {
  if (v.orderType === "Manual Order") {
    if (!v.budgetType?.trim())
      ctx.addIssue({
        code: "custom",
        path: ["budgetType"],
        message: "Pilih alasan agar tipe budget terisi otomatis",
      });
    if (!v.budgetCode?.trim())
      ctx.addIssue({
        code: "custom",
        path: ["budgetCode"],
        message: "Pilih alasan agar kode budget terisi otomatis",
      });
  }
});

/** Input HP: hanya angka, 0 di depan dibuang, selalu disimpan dengan +62. */
function typedPhone(raw: string): string {
  let d = raw.replace(/\D/g, "");
  if (raw.trim().startsWith("+62")) d = d.slice(2);
  d = d.replace(/^0+/, "");
  return d ? `+62${d}` : "";
}

const initial = {
  agentName: "",
  priority: "",
  reshipReason: "",
  complaintLink: "",
  orderType: "Manual Order",
  warehouse: "DC Ecommerce Tegal",
  poNumber: "",
  customerName: "",
  phone: "",
  email: "",
  address: "",
  province: "",
  city: "",
  district: "",
  postalCode: "",
  courier: LOCKED_COURIER,
  awb: "",
  sku: "",
  erpCode: "",
  qty: "1",
  product: "",
  orderNo: "",
  budgetType: "",
  budgetCode: "",
  note: "",
};

function CreateRequest() {
  const { currentAccount } = useStore();
  // Admin Fulfillment tidak boleh membuat request — hanya menerima dan mengerjakan.
  if (currentAccount?.position === "Admin Fulfillment" || currentAccount?.position === "Koordinator") {
    return (
      <div className="mx-auto max-w-md space-y-3 rounded-lg border border-border bg-background p-6 text-center">
        <p className="text-sm text-muted-foreground">
          {currentAccount?.position === "Koordinator"
            ? "Akun Koordinator hanya untuk monitoring dan tidak bisa membuat request."
            : "Akun Admin Fulfillment tidak bisa membuat request. Request dibuat oleh Customer Service."}
        </p>
        <Button asChild variant="outline" size="sm">
          <Link to="/pengiriman-ulang">Kembali ke Dashboard</Link>
        </Button>
      </div>
    );
  }
  return <CreateRequestForm />;
}

function CreateRequestForm() {
  const { createRequest, findDuplicate, actorName } = useStore();
  const navigate = useNavigate();
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const set = (key: keyof typeof initial, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));
  // Setiap SKU punya QTY & ERP Code sendiri; Total QTY otomatis = jumlah semua QTY SKU.
  const [skus, setSkus] = useState<{ sku: string; qty: string; erp: string }[]>([{ sku: "", qty: "1", erp: "" }]);
  const syncSkus = (next: { sku: string; qty: string; erp: string }[]) => {
    setSkus(next);
    setForm((prev) => ({
      ...prev,
      sku: next.map((x) => x.sku.trim()).filter(Boolean).join(", "),
      qty: String(next.reduce((sum, x) => sum + (Number(x.qty) || 0), 0)),
      erpCode: next.map((x) => x.erp.trim()).filter(Boolean).join(", "),
    }));
  };
  const setSkuAt = (i: number, v: string) =>
    syncSkus(skus.map((x, j) => (j === i ? { ...x, sku: v } : x)));
  const setQtyAt = (i: number, v: string) =>
    syncSkus(skus.map((x, j) => (j === i ? { ...x, qty: v } : x)));
  const setErpAt = (i: number, v: string) =>
    syncSkus(skus.map((x, j) => (j === i ? { ...x, erp: v } : x)));
  const addSku = () => syncSkus([...skus, { sku: "", qty: "1", erp: "" }]);
  const removeSku = (i: number) => {
    const next = skus.filter((_, j) => j !== i);
    syncSkus(next.length ? next : [{ sku: "", qty: "1", erp: "" }]);
  };

  const isManual = form.orderType === "Manual Order";
  const autoBudget = budgetForReason(form.reshipReason);

  // Alasan menentukan Tipe & Kode Budget secara otomatis.
  const pickReason = (v: string) => {
    const b = budgetForReason(v);
    setForm((prev) => ({ ...prev, reshipReason: v, ...(b ?? {}) }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse({ ...form, courier: LOCKED_COURIER, phone: formatPhone62(form.phone) });
    // Satu baris = satu SKU/ERP; koma adalah pemisah antarbaris saat disimpan.
    const skuError = skus.some((x) => x.sku.includes(","))
      ? "Isi satu SKU per baris tanpa tanda koma."
      : "";
    // ERP Code dan QTY wajib pada setiap baris SKU yang diisi.
    const erpError = skus.some((x) => x.sku.trim() && !x.erp.trim())
      ? "ERP Code wajib diisi untuk setiap SKU."
      : skus.some((x) => x.erp.includes(","))
        ? "Isi satu ERP Code per baris tanpa tanda koma."
        : "";
    const qtyError = skus.some((x) => x.sku.trim() && !x.qty.trim())
      ? "QTY wajib diisi untuk setiap SKU."
      : skus.some((x) => x.sku.trim() && (!Number.isInteger(Number(x.qty)) || Number(x.qty) < 1))
        ? "QTY setiap SKU harus berupa angka bulat minimal 1."
        : "";
    if (!parsed.success || skuError || erpError || qtyError) {
      const next: Record<string, string> = {};
      if (!parsed.success) for (const issue of parsed.error.issues) next[String(issue.path[0])] = issue.message;
      if (skuError) next["sku"] = skuError;
      if (erpError) next["erpCode"] = erpError;
      if (qtyError) next["qty"] = qtyError;
      setErrors(next);
      toast.error("Periksa kembali isian form");
      return;
    }
    setErrors({});
    const d = parsed.data;
    const payload = {
      customerName: d.customerName,
      phone: d.phone,
      address: `${d.address}, ${d.district}, ${d.city}, ${d.province}`,
      orderNo: d.poNumber,
      product: d.sku,
      qty: d.qty,
      orderType: d.orderType,
      warehouse: d.warehouse,
      agentName: d.agentName,
      priority: d.priority,
      poNumber: d.poNumber,
      email: d.email,
      province: d.province,
      city: d.city,
      district: d.district,
      postalCode: d.postalCode,
      courier: d.courier,
      awb: autoAwb(d.reshipReason, d.poNumber),
      sku: d.sku,
      erpCode: d.erpCode,
      budgetType: d.budgetType ?? "",
      budgetCode: d.budgetCode ?? "",
      reshipReason: d.reshipReason,
      complaintLink: d.complaintLink,
      note: d.note ?? "",
    };

    const duplicate = findDuplicate(payload);
    if (duplicate) {
      toast.error("Request ditolak: nomor order sudah pernah dibuat", {
        description: `Nomor order ${payload.orderNo} sudah direquest oleh ${duplicate.agentName || duplicate.createdByName || "-"} di tiket ${duplicate.ticket} (status ${duplicate.status}).`,
        duration: 9000,
        action: {
          label: "Lihat Request",
          onClick: () => navigate({ to: "/request/$ticket", params: { ticket: duplicate.ticket } }),
        },
      });
      return;
    }

    const ticket = createRequest(payload);
    toast.success(`Request dibuat dengan nomor tiket ${ticket}`);
    setForm(initial);
    syncSkus([{ sku: "", qty: "1", erp: "" }]);
    navigate({ to: "/request/$ticket", params: { ticket } });
  };

  const err = (k: string) =>
    errors[k] ? <p className="mt-1 text-xs text-destructive">{errors[k]}</p> : null;

  // Dirender sebagai pemanggilan fungsi (bukan <Pick />) supaya Radix Select
  // tidak ke-reset setiap kali form re-render.
  const renderPick = ({
    label,
    field,
    options,
    placeholder,
    disabled,
    onPick,
  }: {
    label: string;
    field: keyof typeof initial;
    options: readonly string[];
    placeholder: string;
    disabled?: boolean;
    onPick?: (v: string) => void;
  }) => (
    <div>
      <Label>{label}</Label>
      <Select
        value={form[field]}
        onValueChange={(v) => (onPick ? onPick(v) : set(field, v))}
        disabled={disabled ?? false}
      >
        <SelectTrigger className="mt-1.5 w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {err(field)}
    </div>
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Form Pembuatan Request</h1>
        <p className="text-sm text-muted-foreground">
          Nomor tiket dibuat otomatis
        </p>
      </div>

      <form
        onSubmit={submit}
        className="space-y-6 rounded-lg border border-border bg-background p-4 sm:p-5"
      >
        <div className="flex items-center gap-2 text-brand">
          <PackagePlus className="size-5" />
          <h2 className="text-base font-semibold text-foreground">Pengiriman Ulang</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {renderPick({
            label: "Alasan *",
            field: "reshipReason",
            options: RESHIP_REASONS,
            placeholder: "Pilih alasan",
            onPick: pickReason,
          })}
          <div>
            <Label htmlFor="complaintLink">Link Bukti Customer Complain *</Label>
            <Input
              id="complaintLink"
              className="mt-1.5"
              placeholder="https://drive.google.com/..."
              value={form.complaintLink}
              onChange={(e) => set("complaintLink", e.target.value)}
            />
            {err("complaintLink")}
          </div>
        </div>

        <h2 className="border-t border-border pt-5 text-base font-semibold">Data Pesanan</h2>

        <div className="grid gap-4 md:grid-cols-3">
          {renderPick({
            label: "Tipe Pesanan *",
            field: "orderType",
            options: ORDER_TYPES,
            placeholder: "Pilih tipe pesanan",
          })}
          {renderPick({
            label: "Magpie Warehouse *",
            field: "warehouse",
            options: WAREHOUSES,
            placeholder: "Pilih warehouse",
          })}
          <div>
            <Label htmlFor="agentName">Nama Agent *</Label>
            <Input
              id="agentName"
              className="mt-1.5"
              placeholder="Nama CS yang membuat case"
              value={form.agentName}
              onChange={(e) => set("agentName", e.target.value)}
            />
            {err("agentName")}
          </div>
          <div>
            <Label>Priority *</Label>
            <Select value={form.priority} onValueChange={(v) => set("priority", v)}>
              <SelectTrigger className="mt-1.5 w-full">
                <SelectValue placeholder="Pilih priority" />
              </SelectTrigger>
              <SelectContent>
                {PRIORITIES.map((o) => (
                  <SelectItem key={o} value={o}>
                    {o}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {err("priority")}
          </div>
          <div>
            <Label htmlFor="poNumber">PO Number *</Label>
            <Input
              id="poNumber"
              className="mt-1.5"
              placeholder="PO-2026-0001"
              value={form.poNumber}
              onChange={(e) => set("poNumber", e.target.value)}
            />
            {err("poNumber")}
          </div>
          <div>
            <Label htmlFor="customerName">Nama Pembeli *</Label>
            <Input
              id="customerName"
              className="mt-1.5"
              placeholder="Masukkan nama pembeli"
              value={form.customerName}
              onChange={(e) => set("customerName", e.target.value)}
            />
            {err("customerName")}
          </div>
          <div>
            <Label htmlFor="phone">No. HP (diawali +62) *</Label>
            <div className="mt-1.5 flex">
              <span className="inline-flex items-center rounded-l-md border border-r-0 border-input bg-muted px-3 text-sm font-medium text-muted-foreground">
                +62
              </span>
              <Input
                id="phone"
                inputMode="numeric"
                className="rounded-l-none"
                placeholder="81234567890"
                value={form.phone.startsWith("+62") ? form.phone.slice(3) : form.phone}
                onChange={(e) => set("phone", typedPhone(e.target.value))}
              />
            </div>
            {err("phone")}
          </div>
          <div>
            <Label htmlFor="email">Email *</Label>
            <Input
              id="email"
              type="email"
              className="mt-1.5"
              placeholder="nama@email.com"
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
            />
            {err("email")}
          </div>
          <div className="md:col-span-3">
            <Label htmlFor="note">Note (Opsional)</Label>
            <Textarea
              id="note"
              className="mt-1.5"
              rows={2}
              placeholder="Catatan tambahan untuk tim operasional, misalnya instruksi khusus pengiriman"
              value={form.note}
              onChange={(e) => set("note", e.target.value)}
            />
            {err("note")}
          </div>
        </div>

        <div className="border-t border-border pt-5">
          <h2 className="mb-4 text-base font-semibold">Alamat Pengiriman</h2>
          <div className="space-y-4">
            <div>
              <Label htmlFor="address">Alamat Pengiriman *</Label>
              <Textarea
                id="address"
                className="mt-1.5"
                rows={3}
                placeholder="Nama jalan, nomor rumah, RT/RW, patokan, kode pos"
                value={form.address}
                onChange={(e) => set("address", e.target.value)}
              />
              {err("address")}
            </div>
            <div className="grid gap-4 md:grid-cols-4">
              {renderPick({
                label: "Provinsi *",
                field: "province",
                options: PROVINCES,
                placeholder: "Pilih provinsi",
                onPick: (v: string) =>
                  setForm((prev) => ({ ...prev, province: v, city: "", district: "" })),
              })}
              {renderPick({
                label: "Kota/Kabupaten *",
                field: "city",
                options: citiesOf(form.province),
                placeholder: form.province ? "Pilih kota/kabupaten" : "Pilih provinsi dulu",
                disabled: !form.province,
                onPick: (v: string) => setForm((prev) => ({ ...prev, city: v, district: "" })),
              })}
              {renderPick({
                label: "Kecamatan *",
                field: "district",
                options: districtsOf(form.province, form.city),
                placeholder: form.city ? "Pilih kecamatan" : "Pilih kota dulu",
                disabled: !form.city,
              })}
              <div>
                <Label htmlFor="postalCode">Kode Pos *</Label>
                <Input
                  id="postalCode"
                  inputMode="numeric"
                  maxLength={5}
                  className="mt-1.5"
                  placeholder="contoh 52111"
                  value={form.postalCode}
                  onChange={(e) => set("postalCode", e.target.value.replace(/\D/g, "").slice(0, 5))}
                />
                {err("postalCode")}
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-border pt-5">
          <h2 className="mb-4 text-base font-semibold">Pengiriman &amp; Barang</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <Label htmlFor="courier">Kurir *</Label>
              <Input id="courier" className="mt-1.5 font-medium" value={LOCKED_COURIER} readOnly disabled />
              <p className="mt-1 text-xs text-muted-foreground">Kurir dikunci ke JNE</p>
            </div>
            <div>
              <Label htmlFor="awb">No. AWB (otomatis)</Label>
              <Input
                id="awb"
                className="mt-1.5 font-medium"
                placeholder="Terisi dari alasan + PO Number"
                value={autoAwb(form.reshipReason, form.poNumber)}
                readOnly
              />
              <p className="mt-1 text-xs text-muted-foreground">
                {"\n"}
              </p>
            </div>
            <div className="md:col-span-2">
              <Label>SKU, QTY &amp; ERP Code *</Label>
              <div className="mt-1.5 space-y-2">
                <div className="flex gap-2 text-xs font-medium text-muted-foreground">
                  <span className="min-w-0 flex-1">SKU</span>
                  <span className="w-20 text-center">QTY *</span>
                  <span className="w-36">ERP Code *</span>
                  {skus.length > 1 && <span className="w-9" />}
                </div>
                {skus.map((v, i) => (
                  <div key={i} className="flex gap-2">
                    <Input
                      id={`sku-${i}`}
                      className="min-w-0 flex-1"
                      placeholder={`SKU-00${i + 1}`}
                      value={v.sku}
                      onChange={(e) => setSkuAt(i, e.target.value)}
                    />
                    <Input
                      aria-label={`QTY SKU ${i + 1}`}
                      aria-required="true"
                      className="w-20 text-center"
                      type="number"
                      min={1}
                      value={v.qty}
                      onChange={(e) => setQtyAt(i, e.target.value)}
                    />
                    <Input
                      aria-label={`ERP Code SKU ${i + 1}`}
                      aria-required="true"
                      className="w-36"
                      placeholder="ERP-001"
                      value={v.erp}
                      onChange={(e) => setErpAt(i, e.target.value)}
                    />
                    {skus.length > 1 && (
                      <Button type="button" variant="outline" size="icon" aria-label="Hapus SKU" onClick={() => removeSku(i)}>
                        <X className="size-4" />
                      </Button>
                    )}
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={addSku}>
                  <Plus className="size-4" /> Tambah SKU
                </Button>
              </div>
              {err("sku")}
              {err("erpCode")}
              {err("qty")}
            </div>
          </div>
        </div>

        <div className="border-t border-border pt-5">
          <h2 className="mb-1 text-base font-semibold">Budget</h2>
          <p className="mb-4 text-xs text-muted-foreground">
            Terisi otomatis dari Alasan: Produk Kurang/Salah/Rusak/Hilang → Operasional, Quality/Kompensasi → Customer Care.
          </p>
          <div className="grid gap-4 md:grid-cols-3">
            {renderPick({
              label: `Tipe Budget ${isManual ? "*" : ""}`,
              field: "budgetType",
              options: BUDGET_TYPES,
              placeholder: autoBudget ? "Pilih tipe budget" : "Pilih alasan dulu",
              disabled: true,
            })}
            <div>
              <Label htmlFor="budgetCode">Kode Budget {isManual ? "*" : ""}</Label>
              <Input
                id="budgetCode"
                className="mt-1.5 font-medium"
                placeholder="Pilih alasan dulu"
                value={form.budgetCode}
                readOnly
              />
              {err("budgetCode")}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <Button type="button" variant="outline" className="h-11" onClick={() => { setForm(initial); syncSkus([{ sku: "", qty: "1", erp: "" }]); }}>
            Batal
          </Button>
          <Button type="submit" className="h-11">Kirim Request</Button>
        </div>
      </form>
    </div>
  );
}

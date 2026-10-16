import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { PRIORITIES } from "@/lib/types";
import { useStore } from "@/lib/store";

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
import { BRANDS, CASE_CATEGORIES, MARKETPLACES, useTaskForce } from "@/lib/taskforce";

export const Route = createFileRoute("/task-force/buat")({
  head: () => ({
    meta: [
      { title: "Buat Task Force Follow Up Case" },
      {
        name: "description",
        content:
          "Form pembuatan Task Force Follow Up Case: nomor order, marketplace, brand, nama agent, kategori case, dan catatan.",
      },
      { property: "og:title", content: "Buat Task Force Follow Up Case" },
      {
        property: "og:description",
        content: "Isi data case untuk diteruskan ke Tim Operasional.",
      },
    ],
  }),
  component: CreateCase,
});

const schema = z.object({
  agentName: z.string().trim().min(2, "Nama agent wajib diisi").max(60),
  priority: z.enum(["Urgent", "Medium", "Low"], { message: "Priority wajib dipilih" }),
  orderNo: z.string().trim().min(2, "No. Order wajib diisi").max(60),
  marketplace: z.string().min(1, "Marketplace wajib dipilih"),
  brand: z.string().min(1, "Brand wajib dipilih"),
  caseCategory: z.string().min(1, "Kategori case wajib dipilih"),
  notes: z.string().trim().max(500).optional(),
});

const initial = {
  agentName: "",
  priority: "",
  orderNo: "",
  marketplace: "",
  brand: "",
  caseCategory: "",
  notes: "",
};

function CreateCase() {
  const { currentAccount } = useStore();
  // Admin Fulfillment & Koordinator tidak boleh membuat case.
  if (currentAccount?.position === "Admin Fulfillment" || currentAccount?.position === "Koordinator") {
    return (
      <div className="mx-auto max-w-md space-y-3 rounded-lg border border-border bg-background p-6 text-center">
        <p className="text-sm text-muted-foreground">
          {currentAccount?.position === "Koordinator"
            ? "Akun Koordinator hanya untuk monitoring dan tidak bisa membuat case."
            : "Akun Admin Fulfillment tidak bisa membuat case. Case dibuat oleh Customer Service."}
        </p>
        <Button asChild variant="outline" size="sm">
          <Link to="/task-force">Kembali ke Daftar Case</Link>
        </Button>
      </div>
    );
  }
  return <CreateCaseForm />;
}

function CreateCaseForm() {
  const { createCase, findTfByOrderNo } = useTaskForce();
  const { actorName } = useStore();
  const navigate = useNavigate();
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const set = (key: keyof typeof initial, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const err = (k: string) =>
    errors[k] ? <p className="mt-1 text-xs text-destructive">{errors[k]}</p> : null;

  const renderPick = ({
    label,
    field,
    options,
    placeholder,
  }: {
    label: string;
    field: keyof typeof initial;
    options: readonly string[];
    placeholder: string;
  }) => (
    <div>
      <Label>{label}</Label>
      <Select value={form[field]} onValueChange={(v) => set(field, v)}>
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
    const dup = findTfByOrderNo(parsed.data.orderNo);
    if (dup) {
      toast.error("Case ditolak: nomor order sudah pernah dibuat", {
        duration: 9000,
        description: `No. order ${dup.orderNo} sudah direquest oleh ${dup.agentName || dup.createdByName || "-"} di tiket ${dup.id} (status ${dup.progress ?? "Menunggu Diterima"}).`,
      });
      return;
    }
    const id = createCase({ ...parsed.data, agentName: parsed.data.agentName });
    toast.success(`Case dibuat dengan nomor ${id}`);
    setForm(initial);
    navigate({ to: "/task-force/$id", params: { id } });
  };

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" asChild className="-mb-2 w-fit">
        <Link to="/task-force">
          <ArrowLeft className="size-4" />
          Kembali ke Daftar Case
        </Link>
      </Button>

      <div>
        <h1 className="text-xl font-bold">Buat Task Force Follow Up Case</h1>
        <p className="text-sm text-muted-foreground">
          Nomor case dibuat otomatis.
        </p>
      </div>

      <form
        onSubmit={submit}
        className="space-y-6 rounded-xl border border-border bg-background p-5"
      >
        <div className="flex items-center gap-2 text-brand">
          <ClipboardList className="size-5" />
          <h2 className="text-base font-semibold text-foreground">Data Case</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <Label htmlFor="orderNo">No. Order *</Label>
            <Input
              id="orderNo"
              className="mt-1.5"
              placeholder="Contoh: INV-2026-0001"
              value={form.orderNo}
              onChange={(e) => set("orderNo", e.target.value)}
            />
            {err("orderNo")}
          </div>
          {renderPick({
            label: "Marketplace *",
            field: "marketplace",
            options: MARKETPLACES,
            placeholder: "Pilih marketplace",
          })}
          {renderPick({
            label: "Brand *",
            field: "brand",
            options: BRANDS,
            placeholder: "Pilih brand",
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
          {renderPick({
            label: "Kategori Case *",
            field: "caseCategory",
            options: CASE_CATEGORIES,
            placeholder: "Pilih kategori case",
          })}
        </div>

        <div>
          <Label htmlFor="notes">Notes (opsional)</Label>
          <Textarea
            id="notes"
            rows={3}
            className="mt-1.5"
            placeholder="Keterangan tambahan untuk Tim Operasional"
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
          />
          {err("notes")}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <Button type="button" variant="outline" className="h-11" onClick={() => setForm(initial)}>
            Batal
          </Button>
          <Button type="submit" className="h-11">Kirim Case</Button>
        </div>
      </form>
    </div>
  );
}

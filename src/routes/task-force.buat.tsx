import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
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
import { createFollowUpDispatched } from "@/lib/follow-up-dispatched.functions";
import { canSubmitFollowUpDispatched, FOLLOW_UP_SESSION_KEY, routesToFollowUpDispatched } from "@/lib/follow-up-dispatched";
import { followUpSessionUsable, isFollowUpSessionError } from "@/lib/follow-up-session";
import { FollowUpSessionDialog } from "@/components/FollowUpSessionDialog";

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
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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
  // Admin Fulfillment, Koordinator & Dispatched tidak boleh membuat case.
  if (currentAccount?.position === "Admin Fulfillment" || currentAccount?.position === "Koordinator" || currentAccount?.position === "Dispatched") {
    return (
      <div className="mx-auto max-w-md space-y-3 rounded-lg border border-border bg-background p-6 text-center">
        <p className="text-sm text-muted-foreground">
          {currentAccount?.position === "Koordinator"
            ? "Akun Koordinator hanya untuk monitoring dan tidak bisa membuat case."
            : currentAccount?.position === "Dispatched"
              ? "Akun Dispatched tidak bisa membuat case. Case Dispatched dikerjakan lewat Follow Up Dispatched."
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
  const { createCase, findTfByOrderNo, ready, receiveTfCase } = useTaskForce();
  const { currentAccount } = useStore();
  const createDispatched = useServerFn(createFollowUpDispatched);
  const navigate = useNavigate();
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [pendingCase, setPendingCase] = useState<z.infer<typeof schema> | null>(null);
  const toDispatched = routesToFollowUpDispatched(form.caseCategory);

  function caseCreated(id: string) {
    toast.success(`Case dibuat dengan nomor ${id}`);
    setForm(initial);
    void navigate({ to: "/task-force/$id", params: { id } });
  }

  async function sendDispatchedCase(input: z.infer<typeof schema>, session: string) {
    const item = await createDispatched({ data: { ...input, session } });
    receiveTfCase(item);
    caseCreated(item.id);
  }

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
        <SelectTrigger aria-label={label} className="mt-1.5 w-full">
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

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || pendingCase || !ready) return;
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
    setSaving(true);
    try {
      if (routesToFollowUpDispatched(parsed.data.caseCategory)) {
        if (!canSubmitFollowUpDispatched(currentAccount?.position)) throw new Error("Hanya Customer Care yang bisa mengirim case ke Follow Up Dispatched.");
        const session = sessionStorage.getItem(FOLLOW_UP_SESSION_KEY);
        if (!currentAccount || !followUpSessionUsable(session, currentAccount.id)) {
          setPendingCase(parsed.data);
          return;
        }
        await sendDispatchedCase(parsed.data, session);
      } else {
        caseCreated(createCase(parsed.data));
      }
    } catch (error) {
      if (isFollowUpSessionError(error)) setPendingCase(parsed.data);
      else toast.error(error instanceof Error ? error.message : "Case gagal dikirim. Coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <FollowUpSessionDialog open={pendingCase !== null} onClose={() => setPendingCase(null)} onVerified={async session => {
        if (!pendingCase) return;
        await sendDispatchedCase(pendingCase, session);
      }} />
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
              <SelectTrigger aria-label="Priority" className="mt-1.5 w-full">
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
          {form.caseCategory && <p className="text-sm font-medium text-status-process md:col-span-3">Tim pengerjaan: {toDispatched ? "Dispatched" : "Admin Fulfillment"}</p>}
        </div>

        <div>
          <Label htmlFor="notes">Notes (opsional)</Label>
          <Textarea
            id="notes"
            rows={3}
            className="mt-1.5"
            placeholder={toDispatched ? "Keterangan tambahan untuk tim Dispatched" : "Keterangan tambahan untuk Tim Operasional"}
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
          />
          {err("notes")}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <Button type="button" variant="outline" className="h-11" onClick={() => setForm(initial)}>
            Batal
          </Button>
          <Button type="submit" className="h-11" disabled={saving || !ready}>{saving ? "Mengirim…" : "Kirim Case"}</Button>
        </div>
      </form>
    </div>
  );
}

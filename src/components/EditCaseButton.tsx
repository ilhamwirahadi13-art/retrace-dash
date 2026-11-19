import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useStore } from "@/lib/store";
import { editRecord } from "@/lib/records.functions";
import { canEditCase, editFields, validateCasePatch, type EditableCollection } from "@/lib/case-edit";
import { CASE_CATEGORIES } from "@/lib/taskforce";
import { FOLLOW_UP_DISPATCHED, routesToFollowUpDispatched } from "@/lib/follow-up-dispatched";

export function EditCaseButton({ collection, caseId, record }: { collection: EditableCollection | typeof FOLLOW_UP_DISPATCHED; caseId: string; record: object }) {
  const { currentAccount } = useStore();
  const edit = useServerFn(editRecord);
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [original, setOriginal] = useState<Record<string, unknown>>({});
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!currentAccount || !canEditCase(currentAccount.position)) return null;
  const schemaCollection = collection === FOLLOW_UP_DISPATCHED ? "taskforce" : collection;
  const fields = editFields[schemaCollection];
  const changeOpen = (value: boolean) => {
    if (busy) return;
    setOpen(value); setPassword(""); setError("");
    if (value) {
      const snapshot = { ...record } as Record<string, unknown>;
      setOriginal(snapshot);
      setValues(Object.fromEntries(fields.map(f => [f.key, String(snapshot[f.key] ?? "")])));
    }
  };
  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline"><Pencil className="size-4" /> Edit</Button></DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>Edit case {caseId}</DialogTitle><DialogDescription>Perubahan data oleh {currentAccount.name}. Status, penugasan, dan riwayat pengerjaan tetap tersimpan.</DialogDescription></DialogHeader>
        <form onSubmit={async e => {
          e.preventDefault(); setError("");
          try {
            const patch = Object.fromEntries(fields.filter(f => values[f.key] !== String(original[f.key] ?? "")).map(f => [f.key, f.numeric ? Number(values[f.key]) : values[f.key] ?? ""]));
            validateCasePatch(schemaCollection, patch);
            setBusy(true);
            await edit({ data: { collection, id: caseId, email: currentAccount.email, password, original, patch } });
            setOpen(false); setPassword(""); toast.success("Perubahan case berhasil disimpan.");
          } catch (err) { setError(err instanceof Error ? err.message : "Perubahan gagal disimpan."); }
          finally { setBusy(false); }
        }} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map(f => {
              const options = f.key === "caseCategory" ? collection === FOLLOW_UP_DISPATCHED ? CASE_CATEGORIES.filter(routesToFollowUpDispatched) : CASE_CATEGORIES : f.options;
              const fieldId = `edit-${collection}-${f.key}`;
              return <div key={f.key} className={f.multiline ? "space-y-2 sm:col-span-2" : "min-w-0 space-y-2"}>
                <Label htmlFor={fieldId}>{f.label}{f.required ? " *" : ""}</Label>
                {options ? <Select value={values[f.key] ?? ""} onValueChange={v => setValues(prev => ({ ...prev, [f.key]: v }))} disabled={busy}>
                  <SelectTrigger id={fieldId} className="w-full"><SelectValue placeholder="Pilih" /></SelectTrigger>
                  <SelectContent>{values[f.key] && !options.includes(values[f.key] ?? "") && <SelectItem value={values[f.key] ?? ""}>{values[f.key]}</SelectItem>}{options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
                </Select> : f.multiline ? <Textarea id={fieldId} value={values[f.key] ?? ""} required={f.required} maxLength={f.key === "note" ? 300 : 4000} onChange={e => setValues(prev => ({ ...prev, [f.key]: e.target.value }))} disabled={busy} /> : <Input id={fieldId} type={f.numeric ? "number" : "text"} min={f.numeric ? 1 : undefined} step={f.numeric ? 1 : undefined} required={f.required} value={values[f.key] ?? ""} onChange={e => setValues(prev => ({ ...prev, [f.key]: e.target.value }))} disabled={busy} />}
              </div>;
            })}
          </div>
          <div className="space-y-2"><Label htmlFor="edit-password">Konfirmasi kata sandi Koordinator</Label><Input id="edit-password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} disabled={busy} /></div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter><Button type="button" variant="outline" disabled={busy} onClick={() => changeOpen(false)}>Batal</Button><Button type="submit" disabled={busy || !password}><Save className="size-4" />{busy ? "Menyimpan…" : "Simpan Perubahan"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
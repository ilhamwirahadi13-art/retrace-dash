import { CustomerFollowUpCheckbox } from "@/components/CustomerFollowUpCheckbox";
import { useCustomerFollowUp } from "@/lib/use-customer-follow-up";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, History, ScanBarcode, Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ProcessBadge } from "@/components/ProcessBadge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { useDispatchFlow } from "@/lib/dispatch";
import { useStore } from "@/lib/store";
import { dispatchedQueue } from "@/lib/work-queue";

export const Route = createFileRoute("/dispatched")({
  head: () => ({
    meta: [
      { title: "FU Taskforce Dispatched — Provio Care" },
      {
        name: "description",
        content:
          "Daftar request pengiriman ulang yang sudah mendapat nomor resi baru dari Tim Operasional, lengkap dengan PIC dan status Done.",
      },
      { property: "og:title", content: "FU Taskforce Dispatched — Provio Care" },
      {
        property: "og:description",
        content: "Pantau request yang sudah dikirim Tim Operasional dan teruskan ke Tim JNE.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DispatchedPage,
});

function DispatchedPage() {
  const followUp = useCustomerFollowUp();
  const { requests, actorName, updateStatus, sendWorkUpdate, currentAccount } = useStore();
  const { entries, entryOf, submitDispatch } = useDispatchFlow();
  // Admin Fulfillment hanya memantau — tidak bisa mengisi Dispatched.
  const readOnly = currentAccount?.position === "Admin Fulfillment" || currentAccount?.position === "Koordinator";
  // Hasil scan resi per tiket — dibandingkan dengan resi dari Tim Operasional.
  const [scans, setScans] = useState<Record<string, string>>({});
  // Nama PIC wajib diisi sebelum mengerjakan agar semua pengerjaan terekap.
  const [picName, setPicName] = useState("");

  // Masuk tab ini jika Tim Operasional/Admin sudah mengirim nomor resi baru.
  const items = requests.filter(
    (r) => r.trackingNo?.trim() && ["Dispatched", "Dikirim"].includes(r.status),
  );
  const pendingCount = dispatchedQueue(requests, entries).length;

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" asChild className="-mb-2 w-fit">
        <Link to="/">
          <ArrowLeft className="size-4" />
          Kembali ke Halaman Awal
        </Link>
      </Button>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">FU Taskforce Dispatched</h1>
          {currentAccount?.position === "Dispatched" && <p className="text-sm font-medium text-status-issue">{pendingCount} belum dikerjakan</p>}
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/riwayat" search={{ modul: "dispatched" }}><History className="size-4" /> Riwayat Saya</Link>
        </Button>
      </div>

      <section className="space-y-3 rounded-lg border border-border bg-background p-3 sm:p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-base font-semibold">Daftar Dispatched</h2>
          {readOnly ? (
            <p className="w-full rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground sm:w-auto">
              Mode lihat saja — pengisian Dispatched hanya untuk akun Dispatched.
            </p>
          ) : (
          <div className="w-full sm:w-64">
            <label htmlFor="dispatched-pic" className="mb-1 block text-xs font-medium text-muted-foreground">
              Nama PIC (wajib sebelum mengerjakan)
            </label>
            <Input
              id="dispatched-pic"
              value={picName}
              onChange={(e) => setPicName(e.target.value)}
              placeholder="Ketik nama PIC"
              className="h-9"
            />
          </div>
          )}
        </div>
        <div className="overflow-x-auto overscroll-x-contain">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th className="py-2 pr-3 font-medium">Follow Up Customer</th>
                <th className="py-2 pr-3 font-medium">No. Tiket</th>
                <th className="py-2 pr-3 font-medium">Pembeli</th>
                <th className="py-2 pr-3 text-lg font-semibold">No. Resi Baru</th>
                <th className="py-2 pr-3 font-medium">PIC</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 pr-3 font-medium">Dibuat</th>
                <th className="py-2 font-medium" />
              </tr>
            </thead>
            <tbody>
              {followUp.sort(items, "dispatched", r => r.ticket).map((r) => {
                const entry = entryOf(r.ticket);
                return (
                  <tr key={r.ticket} className={`border-b border-border/60 last:border-0 ${followUp.confirmed("dispatched", r.ticket) ? "customer-followed-up" : ""}`}>
                    <td className="py-2.5 pr-3"><CustomerFollowUpCheckbox module="dispatched" id={r.ticket} orderNo={r.orderNo} /></td>
                    <td className="py-2.5 pr-3 font-medium">{r.ticket}</td>
                    <td className="py-2.5 pr-3">{r.customerName}</td>
                    <td className="py-2.5 pr-3 text-lg font-bold">{r.trackingNo}</td>
                    <td className="py-2.5 pr-3">{entry?.pic ?? actorName}</td>
                    <td className="py-2.5 pr-3">
                      <ProcessBadge kind="reship" status={r.status} />
                    </td>
                    <td className="py-2.5 pr-3 text-muted-foreground">
                      {formatDateTime(r.createdAt)}
                    </td>
                    <td className="py-2.5">
                      {entry ? (
                        <span className="text-xs text-muted-foreground">
                          Terkirim ke Update JNE {formatDateTime(entry.submittedAt)}
                        </span>
                      ) : readOnly ? (
                        <span className="text-xs text-muted-foreground">Menunggu akun Dispatched</span>
                      ) : (
                        <form
                           className="flex min-w-[18rem] items-center gap-2"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const pic = picName.trim();
                            if (!pic) {
                              toast.error("Isi Nama PIC terlebih dahulu sebelum mengerjakan");
                              return;
                            }
                            const scan = (scans[r.ticket] ?? "").trim();
                            if (!scan) {
                              toast.error("Scan atau masukkan nomor resi terlebih dahulu");
                              return;
                            }
                            if (
                              scan.toLowerCase() !== (r.trackingNo ?? "").trim().toLowerCase()
                            ) {
                              toast.error("Resi ditolak: tidak sama dengan resi dari Tim Operasional", {
                                description: `Resi seharusnya ${r.trackingNo}. Periksa kembali paket sebelum submit.`,
                              });
                              return;
                            }
                            submitDispatch({
                              ticket: r.ticket,
                              trackingNo: r.trackingNo ?? "",
                              pic,
                            });
                            updateStatus(r.ticket, "Dikirim", {
                              note: "Masuk ke tab Update JNE",
                              picName: pic,
                            });
                            sendWorkUpdate(
                              r.ticket,
                              `Dispatched oleh PIC ${pic}: resi ${r.trackingNo}\u00a0`,
                              pic,
                            );
                          }}
                        >
                          <div className="relative">
                            <ScanBarcode className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              value={scans[r.ticket] ?? ""}
                              onChange={(e) =>
                                setScans((prev) => ({ ...prev, [r.ticket]: e.target.value }))
                              }
                              placeholder="Scan resi"
                              className="h-9 w-40 pl-8"
                            />
                          </div>
                          <Button size="sm" type="submit">
                            <Send className="size-4" />
                            Submit
                          </Button>
                        </form>
                      )}
                    </td>
                  </tr>
                );
              })}
              {items.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-muted-foreground">
                    Belum ada request dengan nomor resi baru dari Tim Operasional.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

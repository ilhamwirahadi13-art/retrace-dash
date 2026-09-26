import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type DateRange = { from: string; to: string };

export const emptyDateRange: DateRange = { from: "", to: "" };

/** Cek apakah ISO date masuk rentang [from, to] (format YYYY-MM-DD, inklusif). */
export function inDateRange(iso: string, range: DateRange): boolean {
  const key = new Date(iso).toISOString().slice(0, 10);
  if (range.from && key < range.from) return false;
  if (range.to && key > range.to) return false;
  return true;
}

export function dateRangeSuffix(range: DateRange): string {
  if (!range.from && !range.to) return "";
  return `_${range.from || "awal"}_${range.to || "akhir"}`;
}

/** Filter rentang tanggal Dari–Sampai untuk daftar case dan unduh rekap. */
export function DateRangeFilter({
  value,
  onChange,
}: {
  value: DateRange;
  onChange: (v: DateRange) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
        Dari
        <Input
          type="date"
          className="h-8 w-auto text-xs"
          value={value.from}
          onChange={(e) => onChange({ ...value, from: e.target.value })}
        />
      </label>
      <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
        Sampai
        <Input
          type="date"
          className="h-8 w-auto text-xs"
          value={value.to}
          onChange={(e) => onChange({ ...value, to: e.target.value })}
        />
      </label>
      {(value.from || value.to) && (
        <Button
          variant="ghost"
          size="sm"
          className="h-8 px-2 text-xs"
          onClick={() => onChange(emptyDateRange)}
        >
          <RotateCcw className="size-3.5" />
          Reset
        </Button>
      )}
    </div>
  );
}

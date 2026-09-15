import logoAsset from "@/assets/provio-care.png.asset.json";
import { cn } from "@/lib/utils";

export function BrandLogo({ className }: { className?: string }) {
  return (
    <img
      src={logoAsset.url}
      alt="Provio Care"
      className={cn("object-contain", className)}
    />
  );
}
import logoUrl from "@/assets/opt/provio-care-cropped.webp";
import { cn } from "@/lib/utils";

export function BrandLogo({ className }: { className?: string }) {
  return (
    <img
      src={logoUrl}
      alt="Provio Care"
      className={cn("object-contain", className)}
      loading="eager"
      fetchPriority="high"
      decoding="async"
    />
  );
}
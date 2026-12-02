import type { TrackSideStatus } from "@scope/contracts";
import { cn } from "@/lib/cn";
import { trackStatusMeta } from "@/lib/trackStatus";

export function TrackStatusBadge({ status, className }: { status: TrackSideStatus | null | undefined; className?: string }) {
  const meta = trackStatusMeta(status);
  if (!meta) return null;
  return (
    <span className={cn("inline-flex items-center rounded px-2 py-0.5 text-[11px] leading-4 font-semibold whitespace-nowrap", meta.chip, className)}>
      {meta.label}
    </span>
  );
}

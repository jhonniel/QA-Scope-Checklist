import { TRACK_SIDE_STATUS_LABELS, TRACK_SIDE_STATUSES, type TrackSideStatus } from "@scope/contracts";

export interface TrackStatusMeta {
  label: string;
  chip: string;
}

/** Colours match the PO checklist Backend / Frontend status chips. */
export const TRACK_SIDE_STATUS_META: Record<TrackSideStatus, TrackStatusMeta> = {
  pending: { label: TRACK_SIDE_STATUS_LABELS.pending, chip: "bg-[#f7c4c8] text-[#7a1f28]" },
  done: { label: TRACK_SIDE_STATUS_LABELS.done, chip: "bg-[#2f9e44] text-white" },
  in_development: { label: TRACK_SIDE_STATUS_LABELS.in_development, chip: "bg-[#f08c2e] text-[#2a1a00]" },
  for_qa: { label: TRACK_SIDE_STATUS_LABELS.for_qa, chip: "bg-[#f0c419] text-[#3d2e00]" },
  on_hold: { label: TRACK_SIDE_STATUS_LABELS.on_hold, chip: "bg-[#9ec9f0] text-[#123a6b]" },
  backlog: { label: TRACK_SIDE_STATUS_LABELS.backlog, chip: "bg-[#8b1e2d] text-white" },
};

export function trackStatusMeta(status: TrackSideStatus | null | undefined): TrackStatusMeta | null {
  if (!status) return null;
  return TRACK_SIDE_STATUS_META[status] ?? { label: status, chip: "bg-[#ededf0] text-[#2a2a30]" };
}

export function trackStatusOptions(): { value: TrackSideStatus; label: string }[] {
  return TRACK_SIDE_STATUSES.map((value) => ({ value, label: TRACK_SIDE_STATUS_LABELS[value] }));
}

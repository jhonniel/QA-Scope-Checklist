import { useEffect, useState } from "react";
import type { ActivityLog } from "@scope/contracts";
import { api } from "@/services/api";
import { useAppStore } from "@/store/useAppStore";

/**
 * Newest activity for one project. Reloads when the store records a new
 * entry, so the project log stays current without mixing in other projects.
 */
export function useProjectActivity(projectUuid: string | undefined, enabled: boolean) {
  const refreshToken = useAppStore((s) => s.activities);
  const [items, setItems] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(enabled);

  useEffect(() => {
    if (!enabled || !projectUuid) {
      setItems([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    api
      .listActivity(projectUuid)
      .then((rows) => {
        if (!cancelled) setItems(rows);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, projectUuid, refreshToken]);

  return { items, loading };
}

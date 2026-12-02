import { useCallback, useEffect, useState } from "react";
import type { TaskRemarkOption } from "@scope/contracts";
import { api } from "@/services/api";
import { systemRemarkOptions } from "@/lib/taskStatus";

let cached: TaskRemarkOption[] | null = null;
let inflight: Promise<TaskRemarkOption[]> | null = null;
const listeners = new Set<(remarks: TaskRemarkOption[]) => void>();

async function fetchRemarks(): Promise<TaskRemarkOption[]> {
  if (cached) return cached;
  if (!inflight) {
    inflight = api
      .listTaskRemarks()
      .then((remarks) => {
        cached = remarks;
        return remarks;
      })
      .catch(() => {
        cached = systemRemarkOptions();
        return cached;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

function publish(remarks: TaskRemarkOption[]) {
  cached = remarks;
  for (const listener of listeners) listener(remarks);
}

/** Loads built-in + admin-created remarks for pickers and badges (shared cache). */
export function useTaskRemarks() {
  const [remarks, setRemarks] = useState<TaskRemarkOption[]>(cached ?? systemRemarkOptions);
  const [loading, setLoading] = useState(!cached);

  useEffect(() => {
    listeners.add(setRemarks);
    void fetchRemarks().then((next) => {
      setRemarks(next);
      setLoading(false);
    });
    return () => {
      listeners.delete(setRemarks);
    };
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    cached = null;
    try {
      const next = await api.listTaskRemarks();
      publish(next);
    } catch {
      publish(systemRemarkOptions());
    } finally {
      setLoading(false);
    }
  }, []);

  return { remarks, loading, reload };
}

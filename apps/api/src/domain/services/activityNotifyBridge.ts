import type { ActivityAction } from "@scope/contracts";
import type { ActivityMailNotifier } from "./ActivityMailNotifier.ts";

let notifier: ActivityMailNotifier | null = null;

/** Wired once from `createApp` so `ActivityRepository.record` can schedule mail without DI churn. */
export function setActivityMailNotifier(next: ActivityMailNotifier | null): void {
  notifier = next;
}

export function scheduleActivityNotification(input: {
  projectId: number;
  actorId: number;
  action: ActivityAction;
  subject: string;
}): void {
  notifier?.schedule(input);
}

import type { UserSummary } from "@scope/contracts";
import { cn } from "@/lib/cn";
import { resolveUserAvatarSrc } from "@/lib/multiavatar";

type Size = "xs" | "sm" | "md" | "lg";

const sizeClasses: Record<Size, string> = {
  xs: "size-5",
  sm: "size-7",
  md: "size-9",
  lg: "size-12",
};

const imageClass = "pointer-events-none block size-full max-w-none object-cover object-center";

export interface MemberAvatarProps {
  user: UserSummary;
  size?: Size;
  className?: string;
  /** Hide the tooltip-ish title attribute (e.g. when the name is shown next to it). */
  plain?: boolean;
  /** Override the resolved image (e.g. live preview while picking). */
  srcOverride?: string | null;
}

/**
 * Ring lives on the outer shell; overflow clip on the inner mask.
 * Putting both on one node flattens Multiavatar’s circle edge.
 */
export function MemberAvatar({ user, size = "md", className, plain, srcOverride }: MemberAvatarProps) {
  const src = srcOverride ?? resolveUserAvatarSrc(user);

  return (
    <span
      className={cn("relative inline-block shrink-0 rounded-full bg-transparent ring-2 ring-surface select-none", sizeClasses[size], className)}
      title={plain ? undefined : user.name}
      aria-label={user.name}
      role="img"
    >
      <span className="block size-full overflow-hidden rounded-full bg-surface-sunken">
        <img src={src} alt="" className={imageClass} draggable={false} />
      </span>
    </span>
  );
}

export interface AvatarStackProps {
  users: UserSummary[];
  max?: number;
  size?: Size;
  className?: string;
}

export function AvatarStack({ users, max = 4, size = "sm", className }: AvatarStackProps) {
  const visible = users.slice(0, max);
  const overflow = users.length - visible.length;
  return (
    <div className={cn("flex items-center -space-x-1.5", className)} aria-label={`${users.length} members`}>
      {visible.map((u) => (
        <MemberAvatar key={u.uuid} user={u} size={size} />
      ))}
      {overflow > 0 && (
        <span className={cn("inline-flex items-center justify-center rounded-full bg-surface-muted text-[11px] font-medium text-ink-muted ring-2 ring-surface", sizeClasses[size])}>
          +{overflow}
        </span>
      )}
    </div>
  );
}

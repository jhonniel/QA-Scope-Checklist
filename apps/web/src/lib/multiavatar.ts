import multiavatar from "@multiavatar/multiavatar/esm";
import {
  decodeMultiavatarSeed,
  encodeMultiavatarAvatarUrl,
  isMultiavatarAvatarUrl,
  PUBLIC_GUEST_USER_UUID,
  type UserSummary,
} from "@scope/contracts";

const cache = new Map<string, string>();

/** Stable default seed when the user has not picked an avatar yet. */
export function defaultMultiavatarSeed(user: Pick<UserSummary, "uuid" | "name">): string {
  if (user.uuid === PUBLIC_GUEST_USER_UUID) return `guest:${user.name.trim() || "Guest"}`;
  return user.uuid;
}

/** Active Multiavatar seed: saved pick, else default. */
export function multiavatarSeedFor(user: Pick<UserSummary, "uuid" | "name" | "avatarUrl">): string {
  return decodeMultiavatarSeed(user.avatarUrl) ?? defaultMultiavatarSeed(user);
}

/** Data-URI SVG for a Multiavatar seed. */
export function multiavatarDataUri(seed: string): string {
  const key = seed.trim() || "anonymous";
  const hit = cache.get(key);
  if (hit) return hit;
  // Force the square viewBox to fill the img box so circle masks stay round.
  const svg = String(multiavatar(key)).replace("<svg ", '<svg width="231" height="231" ');
  const uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  cache.set(key, uri);
  return uri;
}

/** Resolve the image `src` for a user (photo URL, Multiavatar pick, or default). */
export function resolveUserAvatarSrc(user: Pick<UserSummary, "uuid" | "name" | "avatarUrl">): string {
  if (user.avatarUrl && !isMultiavatarAvatarUrl(user.avatarUrl)) return user.avatarUrl;
  return multiavatarDataUri(multiavatarSeedFor(user));
}

/** Build a stored avatarUrl for a Multiavatar pick. */
export function multiavatarAvatarUrl(seed: string): string {
  return encodeMultiavatarAvatarUrl(seed);
}

/** Random seeds for the profile picker grid. */
export function randomMultiavatarSeeds(count: number, exclude: Iterable<string> = []): string[] {
  const skip = new Set(exclude);
  const out: string[] = [];
  let guard = 0;
  while (out.length < count && guard < count * 8) {
    guard += 1;
    const seed = `mv-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-3)}${out.length}`;
    if (skip.has(seed)) continue;
    skip.add(seed);
    out.push(seed);
  }
  return out;
}

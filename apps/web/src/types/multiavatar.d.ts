declare module "@multiavatar/multiavatar/esm" {
  /** Returns SVG markup for the given avatar id / seed string. */
  export default function multiavatar(avatarId: string, sansEnv?: boolean, ver?: Record<string, unknown>): string;
}

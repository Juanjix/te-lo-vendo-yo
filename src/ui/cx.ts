/** Minimal class-name joiner (avoids a runtime dependency for one helper). */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

/** Deeper than anything is that this service is sent. */
const DEEPEST = 20

/**
 * Where in something that was sent there is text which no database keeps: with
 * a NUL in it, or half of a character. No one writes either by hand, and
 * Postgres turns away the whole of what it is in. Undefined where all of it
 * can be kept.
 */
export const unwritableIn = (value: unknown, at: string, depth = 0): string | undefined => {
  if (typeof value === 'string') return /[\0\p{Surrogate}]/u.test(value) ? at : undefined
  if (typeof value !== 'object' || value === null) return undefined
  if (depth > DEEPEST) return at
  for (const [key, one] of Object.entries(value)) {
    const found = unwritableIn(key, at) ?? unwritableIn(one, `${at}.${key}`, depth + 1)
    if (found) return found
  }
  return undefined
}

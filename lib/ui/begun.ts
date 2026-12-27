'use client'

import type { Typed } from '@fairgarden/members/lib/profile'
import type { Drawn } from '@fairgarden/members/lib/saving'

/** What somebody began to write in their profile, and has not saved. */
export interface Begun {
  /** Whose profile, by the member's `id`. */
  whose: string
  /** Each answer they changed, how it was before, and the digest it was drawn with. */
  typed: Partial<Typed>
  before: Partial<Typed>
  drawn: Drawn
}

/**
 * Kept for as long as the page is, and nowhere else: people share computers,
 * and this is theirs alone until it is saved. A link and Back finds it again;
 * loading a page anew, signing out, or another member's profile forgets it. It
 * is only ever filled by somebody typing, and so is empty on the server.
 */
let begun: Begun | undefined

/** The browser's own question, whichever page they leave from: what is not saved goes with it. */
const ask = (event: BeforeUnloadEvent) => event.preventDefault()

const keep = (now: Begun | undefined) => {
  if (now && !begun) window.addEventListener('beforeunload', ask)
  if (!now && begun) window.removeEventListener('beforeunload', ask)
  begun = now
}

/** What this member began. Another one looking at theirs is no reason to keep it. */
export const begunBy = (whose: string): Begun | undefined => {
  if (begun && begun.whose !== whose) keep(undefined)
  return begun
}

/** Whether this member's profile says that something is not saved, once it is there. */
export const isBegunBy = (whose: string): boolean => begun?.whose === whose

export const keepBegun = (now: Begun): void => keep(Object.keys(now.typed).length > 0 ? now : undefined)

export const forgetBegun = (): void => keep(undefined)

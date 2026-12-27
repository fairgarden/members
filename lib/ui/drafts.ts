'use client'

/**
 * What somebody began to write in a form and has not sent, by the form. As in
 * `begun.ts`, for as long as the page is there, and nowhere else: a link and
 * Back finds it again, and loading a page anew or signing out forgets it. It
 * is only ever filled by somebody typing, and so is empty on the server.
 */
const drafts = new Map<string, unknown>()

/** The browser's own question, whichever page they leave from: what is not sent goes with it. */
const ask = (event: BeforeUnloadEvent) => event.preventDefault()

/** What was begun in a form. Its name has whose it is in it: another member's is never found. */
export const draftOf = <Draft,>(form: string): Draft | undefined => drafts.get(form) as Draft | undefined

/** Keep it, or, with nothing, forget it. */
export const keepDraft = (form: string, draft: unknown): void => {
  const before = drafts.size
  if (draft === undefined) drafts.delete(form)
  else drafts.set(form, draft)
  if (before === 0 && drafts.size > 0) window.addEventListener('beforeunload', ask)
  if (before > 0 && drafts.size === 0) window.removeEventListener('beforeunload', ask)
}

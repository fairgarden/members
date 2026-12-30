import type { NotTaken } from './opened'

/** What becomes of a form that stays on the page: nothing, where it was taken, since they are on another by then. */
export interface Kept {
  error?: NotTaken
  at?: number
  /** The boxes to look at again, in the order they are on the page, each with why: in a word that its `KeptField` has the words for. */
  wrong?: Record<string, string>
  /** Why it was not taken, where that is about no box: in a word that the form has the words for. */
  said?: string
  /** What was in it, by the boxes, for a page that is drawn anew. */
  typed?: Record<string, string>
}

/** Sent along by every form of a page that can stay as it is (`useSending`), which one without JavaScript can't: that is told on another. */
export const STAYS = 'stays'
/** Whose form it is, by their account: they may be no member yet. */
export const WHOSE = 'whose-form'

/** A form that is not taken as it is, on its way back to whoever sent it. A page that stayed has what was in it; any other gets that with the answer. */
export const sentBack = (form: FormData, why: Pick<Kept, 'wrong' | 'said'>): Kept => ({
  ...why,
  at: Date.now(),
  ...(form.has(STAYS) ? {} : { typed: Object.fromEntries([...form].filter((box): box is [string, string] => typeof box[1] === 'string')) }),
})

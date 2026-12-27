import type { NotTaken } from './opened'

/** What becomes of a form that stays on the page: nothing, where it was taken, since they are on another by then. */
export interface Kept {
  error?: NotTaken
  at?: number
}

/** Sent along by every form of a page that can stay as it is (`useSending`), which one without JavaScript can't: that is told on another. */
export const STAYS = 'stays'
/** Whose form it is, by their account: they may be no member yet. */
export const WHOSE = 'whose-form'

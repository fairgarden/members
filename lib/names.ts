/** Names as they can be seen. Free of imports: a page's words and what is kept both go by it. */

/** Takes up a place in a text and shows nothing: spaces, letters of no width, and a few that are only blank. */
const BLANK = String.raw`\p{White_Space}\p{Default_Ignorable_Code_Point}\p{Cc}\u2800\uFFF9-\uFFFB\u{1D159}`

/** One that can be seen by itself: an accent with no letter under it is not. */
const SEEN = new RegExp(`[^${BLANK}\\p{M}]`, 'u')

/** What says how the letter before it is drawn, as an emoji's color: it goes with that letter. */
const DRAWS = String.raw`\uFE00-\uFE0F\u{E0020}-\u{E007F}\u{E0100}-\u{E01EF}`

const FIRST = new RegExp(`^[${BLANK}]+`, 'u')
/** A joiner after a vowel sign shapes the last letter of some names, in Malayalam or Sinhala. */
const LAST = new RegExp(`(?:(?![${DRAWS}])(?!(?<=\\p{M})[\\u200C\\u200D])[${BLANK}])+$`, 'u')

/** Whether there is anything in it to see. */
export const isSeen = (text: string): boolean => SEEN.test(text)

/** A name without what shows nothing at either end of it, or null where that is all there is. What is inside stays: some scripts are written with it. */
export const seenName = (text: string | null): string | null => (text && isSeen(text) ? text.replace(FIRST, '').replace(LAST, '') : null)

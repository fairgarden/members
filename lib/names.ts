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

/** The scripts whose letters are told apart here. Some hold hands in one word: Japanese is written with three of them, and beside Latin letters, as Chinese and Korean are. */
const SCRIPTS = ['Latin', 'Cyrillic', 'Greek', 'Armenian', 'Georgian', 'Cherokee', 'Coptic', 'Hebrew', 'Arabic', 'Syriac', 'Thaana', 'Nko', 'Ethiopic', 'Mongolian', 'Devanagari', 'Bengali', 'Gurmukhi', 'Gujarati', 'Oriya', 'Tamil', 'Telugu', 'Kannada', 'Malayalam', 'Sinhala', 'Thai', 'Lao', 'Tibetan', 'Myanmar', 'Khmer']
const EAST = String.raw`\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Bopomofo}\p{Script=Hangul}`
const ONE_SCRIPT = [`${EAST}\\p{Script=Latin}`, ...SCRIPTS.map((script) => `\\p{Script_Extensions=${script}}`)].map((letters) => new RegExp(`^[${letters}\\p{Script=Common}\\p{Script=Inherited}]+$`, 'u'))

/** What shows nothing, but for what some letters are joined by, and an emoji drawn: where it is, a word looks like another that it isn't. */
const UNSEEN = new RegExp(String.raw`(?<!\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator})[\uFE00-\uFE0F\u{E0020}-\u{E007F}\u{E0100}-\u{E01EF}]|(?<![\p{M}\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F]|(?=\p{Script=Arabic}|\p{Script=Syriac}|\p{Script=Mongolian})\p{L})[\u200C\u200D]|(?![\u200C\u200D\uFE00-\uFE0F\u{E0020}-\u{E007F}\u{E0100}-\u{E01EF}])[\p{Default_Ignorable_Code_Point}\p{Cc}\u2800\uFFF9-\uFFFB\u{1D159}]`, 'u')

const UNSEEN_ANYWHERE = new RegExp(UNSEEN, 'gu')
const ADDRESS = /[^\s@]@[^\s@]+\.[^\s@]/u

/** A name as another service is told it, which shows it to whoever is there: on one line, with nothing in it that can't be seen; and none where it has an email address in it, as somebody who typed theirs for a name. */
export const toldName = (text: string | null): string | null => {
  const line = seenName(text)?.replace(/[\s\p{Cc}]+/gu, ' ').replace(UNSEEN_ANYWHERE, '') ?? null
  return line !== null && ADDRESS.test(line) ? null : line
}

/** Whether every letter of some words can be seen, and each word is written in one script: “оfficer” with a Cyrillic letter is no officer. */
export const isClear = (text: string): boolean => !UNSEEN.test(text) && (text.match(/[\p{L}\p{M}]+/gu) ?? []).every((word) => ONE_SCRIPT.some((script) => script.test(word)))

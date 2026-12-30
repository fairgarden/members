import { LANGUAGE_TAGS } from './languages.ts'

/**
 * Usernames as an address has them: `maya-o`, `李伟`. The id service makes each
 * from the name somebody prefers, and says it with their profile; nobody types
 * one but to go to it. Free of anything that only runs on the server.
 *
 * What somebody typed is read, and compared, just as that service does: the
 * two have the same lines for it, and the same lists in their tests.
 */

/** The first part of every address of this app's own, which nobody goes by: its pages, what is beside them, and the languages. A test holds it against the folders. `tags` has no page, and is kept: it reads like one, beside `tag`. */
export const OWN_PLACES: ReadonlySet<string> = new Set([
  ...['advisors', 'applicants', 'application-form', 'availability', 'committees', 'dues', 'events', 'friends', 'hours', 'join', 'list', 'policy', 'profile', 'referrals', 'reminders', 'roll', 'status', 'tag', 'tags'],
  ...['_next', 'api', 'auth', 'brand', 'manifest'],
  ...LANGUAGE_TAGS.map((tag) => tag.toLowerCase()),
])

/** How long one may be, which is how long a name may be. */
const LONGEST = 200

/** What is there and is not seen: joiners, and the marks for another form of a letter. An address has none that anybody could type. */
const UNSEEN = /\p{Default_Ignorable_Code_Point}/gu
/** Dots, and what is typed or written for an apostrophe: Hawaiian, Uzbek, Hebrew and what is spelled out from Arabic each have their own. */
const DROPPED = /[.'’‘‛＇`´ʹʺʻʼʽʾʿˈˊˋ′Ꞌꞌ՚׳״]/gu
/** The dot in “Gal·la”. Between other letters it divides words: “阿里·汗”. */
const INNER_DOT = /(?<=\p{Script=Latin}\p{M}*)·(?=\p{Script=Latin})/gu
/** What only makes an Arabic word longer. */
const STRETCHED = /\u0640/gu
/** Two vowels, of Thai and of Lao, that are one letter: taken apart, they are not what a keyboard types. */
const WHOLE = /[^\u0e33\u0eb3]+/gu

/** Latin letters that are no other letter with a mark: as they are written where there are none of them. */
const WRITTEN: Record<string, string> = {
  ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', đ: 'd', ð: 'd', þ: 'th', ł: 'l', ı: 'i', ȷ: 'j', ħ: 'h', ŧ: 't', ŋ: 'n', ĸ: 'k', ƶ: 'z', ƀ: 'b', ǥ: 'g',
  // Azerbaijani, and what languages of West Africa are written with.
  ə: 'a', ǝ: 'e', ɛ: 'e', ɔ: 'o', ɓ: 'b', ɖ: 'd', ɗ: 'd', ƒ: 'f', ɣ: 'g', ɡ: 'g', ƙ: 'k', ɲ: 'n', ɩ: 'i', ɨ: 'i', ʊ: 'u', ʉ: 'u', ʋ: 'v', ƴ: 'y', ɑ: 'a',
}

/** Scripts whose letters are whole without marks: one that stands on a letter by itself says how to read it, and few type it. */
const LETTERS = ['Latin', 'Cyrillic', 'Greek', 'Arabic', 'Hebrew', 'Armenian', 'Georgian', 'Hangul', 'Ethiopic', 'Syriac', 'Tifinagh', 'Cherokee', 'Adlam']
/** Scripts in which marks are vowels, and part of how a name is written. */
const WITH_MARKS = [
  ...['Bengali', 'Devanagari', 'Gujarati', 'Gurmukhi', 'Kannada', 'Khmer', 'Lao', 'Malayalam', 'Mongolian', 'Myanmar', 'Nko', 'Oriya'],
  ...['Sinhala', 'Tamil', 'Telugu', 'Thaana', 'Thai', 'Tibetan'],
]
const only = (...scripts: string[]) => new RegExp(`^(?:${scripts.map((script) => `\\p{Script_Extensions=${script}}`).join('|')})+$`, 'u')
/** Each script, by what a word in it is. A Japanese name can have all three of its own. */
const SCRIPTS = [
  ...LETTERS.map((script) => ({ script, letters: only(script), marks: false })),
  { script: 'Han', letters: only('Han', 'Hiragana', 'Katakana'), marks: false },
  ...WITH_MARKS.map((script) => ({ script, letters: only(script), marks: true })),
]
const scriptOf = (word: string) => {
  const letters = word.replace(/[^\p{L}]/gu, '')
  return SCRIPTS.find((one) => one.letters.test(letters))
}

/** A letter under more marks than any is written with, or twice under the same. */
const PILED = /\p{M}{6}|(\p{M})\1/u
/** The parts of a Korean syllable, which are no letters by themselves. */
const PARTS = /[\u1100-\u11ff\ua960-\ua97f\ud7b0-\ud7ff]/u

/** One word of a username, by the script it is in; undefined for a word that is no part of one. */
const wordIn = (word: string, { script, marks }: (typeof SCRIPTS)[number]): string | undefined => {
  if (script === 'Latin') {
    const plain = word.normalize('NFD').replace(/\p{M}+/gu, '').replace(/[^a-z]/gu, (letter) => WRITTEN[letter] ?? letter)
    return /^[a-z]+$/.test(plain) ? plain : undefined
  }
  if (!marks) return PARTS.test(word) ? undefined : word.replace(/\p{M}+/gu, '')
  return PILED.test(word) ? undefined : word
}

/** The words of a text as a username would have them: each with its digits still in it. */
const wordsOf = (text: string): string[] =>
  text
    .replace(UNSEEN, '')
    .replace(DROPPED, '')
    .replace(WHOLE, (part) => part.normalize('NFKC'))
    // Again, for what that has made of one sign: “…”.
    .replace(DROPPED, '')
    .replace(INNER_DOT, '')
    .replace(STRETCHED, '')
    .toLowerCase()
    .normalize('NFC')
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    // A mark on nothing.
    .map((word) => word.replace(/^\p{M}+/u, ''))
    .filter(Boolean)

const joined = (words: (string | undefined)[]): string | undefined => {
  const username = words.join('-')
  return words.length > 0 && !words.includes(undefined) && username.length <= LONGEST ? username : undefined
}

const decoded = (typed: string): string | undefined => {
  try {
    return decodeURIComponent(typed)
  } catch {
    return undefined
  }
}

/**
 * The username that somebody typed, however they did: with capitals or marks,
 * with spaces, or as a browser has it in an address. Undefined for what is
 * none, with a digit in it, say: `maya-o2` is nobody, and not Maya O.
 */
export const usernameIn = (typed: string): string | undefined => {
  if (typed.length > LONGEST * 12) return undefined
  const words = wordsOf(decoded(typed) ?? '')
  const scripts = words.map(scriptOf)
  const [first] = scripts
  if (!first || scripts.some((script) => script !== first) || words.some((word) => /\p{N}/u.test(word))) return undefined
  return joined(words.map((word) => wordIn(word, first)))
}

/** Letters of other scripts that are drawn as a Latin one is. Never another, nor one less: see `looksOf`. */
const AS_LATIN: Record<string, string> = {
  а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', к: 'k', м: 'm', т: 't', г: 'r', і: 'i', ј: 'j', ѕ: 's', һ: 'h', ԁ: 'd', ԛ: 'q', ԝ: 'w', ӏ: 'l', ѵ: 'v',
  α: 'a', ε: 'e', ο: 'o', ν: 'v', ι: 'i', ρ: 'p', υ: 'u', κ: 'k', χ: 'x', γ: 'y', τ: 't', η: 'n', ω: 'w', ϳ: 'j',
}
/** And letters that are drawn as another of their own script is, or that a keyboard has two of. Never another, nor one less, either. */
const AS_ANOTHER: Record<string, string> = {
  ς: 'σ',
  أ: 'ا', إ: 'ا', آ: 'ا', ٱ: 'ا', ي: 'ی', ى: 'ی', ئ: 'ی', ې: 'ی', ك: 'ک', ه: 'ہ', ھ: 'ہ', ە: 'ہ', ۀ: 'ہ', ۂ: 'ہ', ة: 'ہ', ۃ: 'ہ', ؤ: 'و', ۓ: 'ے',
  ー: '一', ニ: '二', ロ: '口', カ: '力', エ: '工', ト: '卜', タ: '夕', ハ: '八', ヌ: '又', へ: 'ヘ', べ: 'ベ', ぺ: 'ペ', り: 'リ',
}

/**
 * What a username looks like: the same for two that somebody would take for
 * one another, by a letter from another script or a mark. Nobody is given one
 * that looks like somebody else's, so this is what they are compared by; and
 * what somebody typed is looked up by, as many keyboards have one letter for
 * two: `федор-с` leads to `фёдор-с`.
 *
 * What it answers can never change, for any username, once anybody has one.
 * The id service keeps which were somebody's only as digests of it, and can't
 * work them out anew: answered another way there, one that was somebody's
 * would be free, and given to the next person of that name; and answered
 * another way here alone, an address would lead to nobody, or to somebody
 * else. A list in test/username.test.ts holds the two tables to what they
 * were, there as here.
 */
export const looksOf = (username: string): string => {
  const plain = username.normalize('NFD').replace(/(?<=[\p{Script=Cyrillic}\p{Script=Greek}])\p{M}+/gu, '').normalize('NFC')
  const latin = [...plain].map((letter) => AS_LATIN[letter] ?? letter).join('')
  return /^[a-z-]+$/.test(latin) ? latin : [...plain].map((letter) => AS_ANOTHER[letter] ?? letter).join('')
}

/** One somebody can go by here: a page of this app's own is that page. */
export const isTaken = (username: string): boolean => OWN_PLACES.has(username)

/** The path to whoever goes by it. */
export const pathOf = (username: string): string => `/${encodeURIComponent(username)}`

/** The path to somebody's page: by their username, where they have one. */
export const pageOf = ({ id, username }: { id: string; username: string | null }): string => (username ? pathOf(username) : `/list/${id}`)

/** Somebody's page in the list of members, by its own address or by what they go by. */
const PERSON = /^\/(?:list\/)?([^/?#]+)$/
export const isPersons = (page: string): boolean => {
  const [, last] = PERSON.exec(page) ?? []
  return last !== undefined && (page.startsWith('/list/') || !OWN_PLACES.has(last))
}

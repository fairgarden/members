import { LANGUAGE_TAGS } from './languages.ts'

/**
 * Usernames as an address has them: `maya-o`, `李伟`. The id service makes each
 * from the name somebody prefers, and says it with their profile; nobody types
 * one but to go to it. Free of anything that only runs on the server.
 */

/** The first part of every address of this app's own, which nobody goes by: its pages, what is beside them, and the languages. A test holds it against the folders. `tags` has no page, and is kept: it reads like one, beside `tag`. */
export const OWN_PLACES: ReadonlySet<string> = new Set([
  ...['advisors', 'applicants', 'application-form', 'dues', 'friends', 'hours', 'join', 'list', 'policy', 'profile', 'referrals', 'reminders', 'roll', 'status', 'tag', 'tags'],
  ...['_next', 'api', 'auth', 'brand'],
  ...LANGUAGE_TAGS.map((tag) => tag.toLowerCase()),
])

/** Latin letters that are no other letter with a mark: as the id service writes them. */
const WRITTEN: Record<string, string> = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', đ: 'd', ð: 'd', þ: 'th', ł: 'l', ı: 'i', ħ: 'h', ŧ: 't', ŋ: 'n' }

const decoded = (typed: string): string | undefined => {
  try {
    return decodeURIComponent(typed)
  } catch {
    return undefined
  }
}

/** Longer than any name is. */
const LONGEST = 200

/**
 * The username an address means, however it was typed: with capitals, with
 * marks or without, in the browser's own encoding. By the id service's rules:
 * lower case, Latin letters without their marks and other scripts as they are
 * written, dots and apostrophes gone, words joined by hyphens. None for one
 * that can't be read.
 */
export const usernameIn = (typed: string): string | undefined => {
  if (typed.length > LONGEST * 12) return undefined
  const read = decoded(typed)
    ?.toLowerCase()
    .normalize('NFD')
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .normalize('NFC')
    .replace(/[ßæœøđðþłıħŧŋ]/g, (letter) => WRITTEN[letter])
    .replace(/['’‘ʼ`´.·]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}\u200C\u200D]+/gu, '-')
    .replace(/^-+|-+$/g, '')
  return read && read.length <= LONGEST ? read : undefined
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

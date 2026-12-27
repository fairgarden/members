import { TENANT_MARKERS } from '@fairgarden/indicators'
import { LANGUAGE_TAGS } from './languages.ts'

/**
 * Addresses that can't be read: `/%zz`, or one that was cut off in the middle
 * of a letter. Next answers each with an error of its own as soon as one of
 * our pages has an address like it; and `%00`, which it reads, is no letter,
 * and nothing that Postgres can be asked for. They are nobody's here, so they
 * lead to what an address that nobody goes by leads to, before anything reads
 * them. At the API, and where there are files, one is still not found.
 *
 * Imported by `next.config.ts`, so it keeps to syntax Node can strip, and to
 * what is known when building.
 */

/** One letter of an address, as UTF-8 has it: written as it is, or in one to four parts. */
const [HEX, MORE] = ['[0-9a-fA-F]', '%[89abAB][0-9a-fA-F]']
const LETTER = [
  '[^%]',
  `%(?:0[1-9a-fA-F]|[1-7]${HEX})`,
  `%(?:[cC][2-9a-fA-F]|[dD]${HEX})${MORE}`,
  `%(?:[eE]0%[abAB]${HEX}|[eE][1-9a-cA-CeEfF]${MORE}|[eE][dD]%[89]${HEX})${MORE}`,
  `%(?:[fF]0%[9abAB]${HEX}|[fF][1-3]${MORE}|[fF]4%8${HEX})${MORE}${MORE}`,
].join('|')

/** A path that is not made of those. */
export const UNREAD = `(?!(?:${LETTER})*$).+`

/** What nobody goes by: no name is written like it. */
const NOBODY = '-'

/** The rewrites, for `beforeFiles`: in the language the address has, where it has one. */
export const unreadRewrites = (): { source: string; destination: string }[] => [
  { source: `/:apart(api|auth|brand|manifest|_next)/:unread(${UNREAD})`, destination: `/:apart/${NOBODY}` },
  { source: `/:locale(${LANGUAGE_TAGS.map((tag) => tag.replaceAll('-', '\\-')).join('|')})/:unread(${UNREAD})`, destination: `/:locale/${NOBODY}` },
  { source: `/:unread(${UNREAD})`, destination: `/${NOBODY}` },
]

/**
 * The rewrites, for `afterFiles`: `/robots.txt`, `/sw.js` or `/.env`, where
 * there is no such file. Nobody goes by a name with a dot in it, so it is no
 * page that says so, but really not found, for whatever asked: no program
 * takes a page for its file then. They see a path as the indicators leave it,
 * and only once nothing that is served here was found by it.
 */
export const fileRewrites = (): { source: string; destination: string }[] =>
  Object.values(TENANT_MARKERS).map((marker) => ({ source: `/${marker}:tenant/:locale/:prefs/:flags/:file([^/]*\\.[^/]*)`, destination: `/api/${NOBODY}/${NOBODY}` }))

/** What an address asks for after its `?`, as text to look for: nothing where it says it twice, or has what is no letter in it. */
export const askedIn = (value: string | string[] | undefined): string | undefined => (typeof value === 'string' && !value.includes('\0') ? value : undefined)

import { isPersons } from '@fairgarden/members/lib/username'

/** The pages that are under one of the sidebar's by what they are for, and not by their address: a member's hours are looked at from everybody's, and what they are is changed from the list. */
const UNDER: readonly (readonly [RegExp, string])[] = [
  [/^\/hours\/member\//, '/hours/everyone'],
  [/^\/dues\/(?:member\/|totals(?:\/|$))/, '/dues/everyone'],
  [/^\/(?:status\/member|roll)(?:\/|$)/, '/list'],
  [/^\/reminders\/hours$/, '/hours/everyone'],
  [/^\/reminders\/dues$/, '/dues/everyone'],
]

/**
 * Which of the sidebar's pages a page is at: itself, the one it is under, or
 * the nearest over it, as an applicant's is under the applicants. Somebody's
 * page is in the list, or under a member's own profile where they may not see
 * that; and what none of them has is found from the first.
 */
export const listedFor = (path: string, listed: readonly string[]): string => {
  const under = UNDER.find(([page]) => page.test(path))?.[1]
  if (under && listed.includes(under)) return under
  const over = listed.filter((href) => href !== '/' && (path === href || path.startsWith(`${href}/`)))
  if (over.length > 0) return over.reduce((nearest, href) => (href.length > nearest.length ? href : nearest))
  if (!isPersons(path)) return '/'
  return listed.includes('/list') ? '/list' : path.startsWith('/list/') ? '/profile' : '/'
}

/** What a committee's part of the page about them goes by. */
export const placeOf = (committee: string): string => `committee-${committee}`

/** Where whoever asks to be on a committee is answered: at the one that was asked first. */
export const asksAt = ({ first }: { first: string | null }): string => (first ? `/committees#${placeOf(first)}` : '/committees')

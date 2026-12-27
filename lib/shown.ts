import { cookies } from 'next/headers'
import { completeShowing } from './auth.ts'
import { href, type Place } from './href.ts'
import { LANGUAGE_TAGS } from './languages.ts'
import { findMember, keepShown } from './members.ts'
import { currentSession, type Flow } from './session.ts'
import type { Site } from './site.ts'

/**
 * What a member lets the others see of how to reach them: asked by the id
 * service, in a request of its own that they start from their profile. The way
 * back is not a sign-in. It is believed for whoever is signed in here and for
 * nobody else, and changes those two things alone.
 */

/** The part of the profile this is about, where they come back to. */
export const SHOWING_ID = 'from-account'
export const SHOWING = `/profile#${SHOWING_ID}`

/**
 * What became of it, where that is not what they chose. Each says something
 * else of what others can see: the id service keeps what was chosen there,
 * whatever comes of the way back, and the next sign-in brings it.
 *
 * - `unreachable`: they never got there. Nothing was changed.
 * - `refused`: it asked them nothing. Nothing was changed.
 * - `unfinished`: they chose, and that is not here yet.
 * - `someone-else`: they chose, for another account.
 *
 * Calling it off is not said: they know.
 */
const OUTCOMES = ['unreachable', 'refused', 'unfinished', 'someone-else'] as const
export type NotShown = (typeof OUTCOMES)[number]

const TOLD_COOKIE = 'fg_members_shown'
/** As long as it takes to come back, and not for the next time they look. */
const TOLD_SECONDS = 20

const cookieAt = (site: Site) => ({ httpOnly: true, sameSite: 'lax' as const, secure: site.url.startsWith('https:'), path: site.basePath || '/' })

/** What their profile has to say of the request they have just come back from. */
export const toldOfShowing = async (): Promise<NotShown | undefined> => {
  const told = (await cookies()).get(TOLD_COOKIE)?.value
  return OUTCOMES.find((outcome) => outcome === told)
}

/** Have their profile say so, or say nothing more of the time before. */
export const tellOfShowing = async (site: Site, told: NotShown | undefined): Promise<void> => {
  const store = await cookies()
  if (told) store.set(TOLD_COOKIE, told, { ...cookieAt(site), maxAge: TOLD_SECONDS })
  else store.delete({ name: TOLD_COOKIE, path: cookieAt(site).path })
}

/** Their profile, at that part of it, in the language this browser shows the site in. */
export const profileAt = (site: Site, place: Place): string => `${new URL(site.url).origin}${href(SHOWING, place)}`

/** The language of the profile that somebody has just left, by its address: the browser may have no other to go by. */
export const languageLeft = (site: Site, tenant: string, referrer: string | null): string | undefined => {
  const left = referrer && URL.canParse(referrer) ? new URL(referrer) : undefined
  return left && LANGUAGE_TAGS.find((locale) => profileAt(site, { tenant, locale }) === `${left.origin}${left.pathname}#${SHOWING_ID}`)
}

/** Take what came back, and say where to send the browser. */
export const finishShowing = async (site: Site, { tenant, locale, search, flow }: { tenant: string; locale: string | undefined; search: string; flow: Flow }): Promise<string> => {
  const session = await currentSession(site)
  const error = new URLSearchParams(search).get('error')
  // Nobody is here any more. At their profile they would be signed in as whoever the id service has now, without a word: home says what became of what they chose.
  if (!session) return `${site.url}/${error ? (error === 'access_denied' ? '' : '?error=unknown') : '?error=session_ended'}`
  const back = async (told?: NotShown) => {
    await tellOfShowing(site, told)
    return profileAt(site, { tenant, locale })
  }

  if (error) return back(error === 'access_denied' ? undefined : 'refused')
  try {
    const { sub, shownEmail, shownPhone } = await completeShowing(site, search, flow)
    if (sub !== session.sub) return await back('someone-else')
    // Only a member has any others to show it to.
    if (await findMember(site.tenant, sub)) await keepShown(site.tenant, sub, { shownEmail, shownPhone })
    return await back()
  } catch (failure) {
    console.error('[members] asking what to show the other members failed', failure)
    return back('unfinished')
  }
}

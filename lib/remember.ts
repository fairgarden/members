import { cookies } from 'next/headers'
import { preferenceCookies, siteDomain } from '@fairgarden/indicators/cookies'
import { genderOf } from './gender.ts'
import { indicators } from './indicators.ts'
import type { Site } from './site.ts'

/**
 * After signing in: have this browser go by the language and gender the id
 * service has for the person, in the cookies every app on the site reads.
 * Where the two services share a domain id has written them already; where
 * they do not, this is the first this domain hears of them.
 *
 * A language the browser has stays: it may be another for now, to let someone
 * else read a page. Gender is only ever what the id service says, so it is
 * brought up to date, and forgotten when they keep it to themselves (null).
 * Either is left alone when the person did not share it with this service.
 *
 * Returns the language to go on in.
 */
export const rememberPerson = async (
  site: Site,
  { locale, gender }: { locale?: string; gender?: string | null }
): Promise<string | undefined> => {
  const store = await cookies()
  const current = await shownLanguage()
  const remembered = preferenceCookies(
    indicators,
    { locale: current ? undefined : locale, prefs: { gender: gender === null ? null : genderOf(gender) } },
    { url: site.url }
  )
  for (const { name, value, options } of remembered) store.set(name, value, options)
  return current ?? (indicators.isLocale(locale) ? locale : undefined)
}

/** The language this browser shows the site in, where it has one. */
export const shownLanguage = async (): Promise<string | undefined> => {
  const shown = (await cookies()).get(indicators.config.localeCookie!)?.value
  return indicators.isLocale(shown) ? shown : undefined
}

/** Whether a cookie for this service's whole site is one the id service reads and writes too. */
const sharesCookies = (site: Site): boolean => {
  const [here, id] = [site.url, site.issuer].map((url) => new URL(url).hostname)
  return here === id || (siteDomain(here) !== undefined && siteDomain(here) === siteDomain(id))
}

/**
 * Signed out here: the next person in this browser is not addressed as the
 * last one was. Where the cookie is the id service's too, this leaves it
 * there: it asks next whether to sign out of everything, and forgets it only
 * if they do. Where it is not, nobody else will.
 */
export const forgetGender = async (site: Site): Promise<void> => {
  if (sharesCookies(site)) return
  const store = await cookies()
  for (const { name, value, options } of preferenceCookies(indicators, { prefs: { gender: null } }, { url: site.url })) {
    store.set(name, value, options)
  }
}

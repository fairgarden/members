import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { href, type Place } from './href.ts'
import { indicators } from './indicators.ts'
import { shownLanguage } from './remember.ts'

/**
 * For an address that somebody comes to from outside, as from a code on paper:
 * whoever has chosen no language is led to it in their browser's, as the proxy
 * does at `/`. Whoever chose one, or whose address has one, stays where they
 * are, and so does whoever followed a link of the site's own. Asked before it
 * is looked up whom the address leads to, so that this says nothing of that.
 */
export const readInTheirLanguage = async (place: Place, path: string): Promise<void> => {
  if (place.locale !== indicators.defaultLocale || (await shownLanguage())) return
  const asked = await headers()
  const [destination, from] = [asked.get('sec-fetch-dest'), asked.get('sec-fetch-site')]
  if ((destination !== null && destination !== 'document' && destination !== 'iframe') || from === 'same-origin') return
  const locale = indicators.negotiate(asked.get('accept-language'))
  if (locale !== indicators.defaultLocale) redirect(href(path, { ...place, locale }))
}

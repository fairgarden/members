import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { listIn } from '@fairgarden/members/lib/hours-written'
import { othersWhoConfirm } from '@fairgarden/members/lib/membership'
import type { Site } from '@fairgarden/members/lib/site'

/** That nobody changes their own, to somebody who may change everybody else's: and who can change theirs, or what it takes for there to be somebody. */
export async function OwnNote({ site, sub, locale }: { site: Site; sub: string; locale: string }) {
  const names = (await othersWhoConfirm(site, sub)).flatMap(({ name }) => name ?? [])
  return names.length > 0 ? <Locale.OthersCan names={listIn(locale, names, 'disjunction')} /> : <Locale.NobodyElseCan />
}

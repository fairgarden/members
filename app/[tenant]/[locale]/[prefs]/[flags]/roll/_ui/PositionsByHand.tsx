import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { LocaleRoll } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/roll/_locales'
import { idHref } from '@fairgarden/members/lib/href'
import { isolated } from '@fairgarden/members/lib/hours-written'
import type { ListedPosition } from '@fairgarden/members/lib/schema'
import type { Site } from '@fairgarden/members/lib/site'
import { Note } from '@fairgarden/members/lib/ui/Page'

/** The positions of somebody on the list that the id service could not be told of, and where to give them by hand. */
export function PositionsByHand({ site, locale, listed }: { site: Pick<Site, 'issuer'>; locale: string; listed: readonly ListedPosition[] }) {
  const untold = listed.filter(({ isUntold }) => isUntold).map(({ title }) => title)
  if (untold.length === 0) return null
  return (
    <Note>
      <LocaleRoll.PositionByHand positions={isolated(untold.join(', '))} />{' '}
      <TextLink href={idHref(site.issuer, '/positions', locale)}>
        <Locale.SeePositions />
      </TextLink>
    </Note>
  )
}

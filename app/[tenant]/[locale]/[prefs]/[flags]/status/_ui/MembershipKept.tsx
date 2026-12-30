import { Button } from '@fairgarden/design/actions/button'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { memberById } from '@fairgarden/members/lib/hours'
import type { Place } from '@fairgarden/members/lib/href'
import { isKeeper } from '@fairgarden/members/lib/keeper'
import { Link } from '@fairgarden/members/lib/link'
import { changesOf, goodStandingOf } from '@fairgarden/members/lib/membership'
import { siteOf } from '@fairgarden/members/lib/site-request'
import { Note, Stack } from '@fairgarden/members/lib/ui/Page'
import { Changes, GoodStanding } from './Kept'
import { OwnNote } from './OwnNote'
import { Positions } from './Positions'

/** On a member's page, for whoever may let people in, which the page has asked: the way to change what they are, how they stand, and what changed. Of their dues it goes by nothing unless whoever is looking keeps those too. */
export async function MembershipKept({ id, isYou, place }: { id: string; isYou: boolean; place: Place }) {
  const site = await siteOf(place.tenant)
  const locale = place.locale ?? 'en'
  const theirs = await memberById(site.tenant, id)
  if (!theirs) return null
  const [asks, changes] = await Promise.all([goodStandingOf(site, theirs, isYou || (await isKeeper(place.tenant))), changesOf(site.tenant, theirs.sub)])
  return (
    <>
      {isYou ? (
        <Note>
          <OwnNote site={site} sub={theirs.sub} locale={locale} />
        </Note>
      ) : (
        <Stack row>
          <Button render={<Link href={`/status/member/${id}`} prefetch={false} />} nativeButton={false}>
            <Locale.ChangeStatus />
          </Button>
        </Stack>
      )}
      <Positions site={site} member={theirs} locale={locale} confirms />
      <GoodStanding asks={asks} locale={locale} />
      <Changes changes={changes} locale={locale} isTheirs={isYou} />
    </>
  )
}

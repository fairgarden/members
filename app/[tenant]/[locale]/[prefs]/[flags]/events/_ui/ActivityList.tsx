import { Button } from '@fairgarden/design/actions/button'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { Gender } from '@fairgarden/members/lib/gender'
import { doneUpTo, happened } from '@fairgarden/members/lib/home'
import type { Place } from '@fairgarden/members/lib/href'
import { ifFound } from '@fairgarden/members/lib/if-found'
import { indicators } from '@fairgarden/members/lib/indicators'
import { Link } from '@fairgarden/members/lib/link'
import { listAccess } from '@fairgarden/members/lib/list-access'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { nameOf, type Member } from '@fairgarden/members/lib/members'
import type { Site } from '@fairgarden/members/lib/site'
import { AllEvents } from '@fairgarden/members/lib/ui/Events'
import { Note, Stack } from '@fairgarden/members/lib/ui/Page'
import { rowsOf } from './activity'
import { fromElsewhere } from './happened'

/** What a member's language agrees with, for what is their own. */
export const genderOf = async (params: PageProps['params']): Promise<Gender> => (await indicators.read(params)).prefs.gender ?? 'other'

/** What happened, a page of it: all there is from one day back to another, whose words are in it, and the ways to what was before and after. */
export async function ActivityList({ site, place, member, gender, until }: { site: Site; place: Place; member: Member; gender: Gender; /** The last day of it, where that is not today. */ until?: string }) {
  const { isOpen: seesList } = await listAccess(place.tenant)
  const found = await ifFound('what was done', Promise.all([doneUpTo(site.tenant, { sub: member.sub, seesList }, until), fromElsewhere(site, place)]))
  if (!found) {
    return (
      <p>
        <Locale.CannotShow />
      </p>
    )
  }
  const [{ done, older }, others] = found
  const here = others.filter(({ day }) => (until === undefined || day <= until) && (older === null || day > older))
  const rows = await rowsOf(happened(done, here), place.locale ?? 'en', { name: nameOf(member), gender })
  return (
    <>
      {rows.length > 0 || until === undefined ? <AllEvents rows={rows} nothing={<Locale.NoActivityYet />} /> : null}
      {older === null && (rows.length > 0 || until !== undefined) ? (
        <Note>
          <Locale.ThatIsAll />
        </Note>
      ) : null}
      {older !== null || until !== undefined ? (
        <Stack row>
          {older === null ? null : (
            <Button render={<Link href={`/events/activity/${older}`} prefetch={false} />} nativeButton={false}>
              <Locale.ShowOlder />
            </Button>
          )}
          {until === undefined ? null : (
            <Button variant="text" render={<Link href="/events/activity" />} nativeButton={false}>
              <Locale.BackToNewest />
            </Button>
          )}
        </Stack>
      ) : null}
      {/* Of the others there is nothing at all for somebody who may not see who they are. */}
      {seesList ? (
        <Note>
          <Locale.LatelyNote />{' '}
          <TextLink render={<Link href="/profile" />}>
            <Locale.ChangeProfile />
          </TextLink>
        </Note>
      ) : null}
    </>
  )
}

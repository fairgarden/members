import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Button } from '@fairgarden/design/actions/button'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { committeesFor, isLastByCommittee } from '@fairgarden/members/lib/committee-list'
import { isolated } from '@fairgarden/members/lib/hours-written'
import { href } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import { memberInStanding, type PageProps } from '@fairgarden/members/lib/member-page'
import { Page, Stack } from '@fairgarden/members/lib/ui/Page'
import { placeOf } from '@fairgarden/members/lib/ui/places'
import { LocaleCommittees } from '../../_locales'
import { committee as act } from '../../actions'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.Committees.text() }
}

/** The question before somebody leaves a committee. Whoever is on it by a position they hold, or not at all, goes back to where that is said. */
export default async function LeavePage({ params, searchParams }: PageProps<{ committee: string }>) {
  const { committee: at, locale } = await params
  const id = decodeURIComponent(at)
  const { site, place, member } = await memberInStanding({ params, searchParams }, `/committees/${encodeURIComponent(id)}/leave`)
  const found = (await committeesFor(site, { sub: member.sub, confirms: false, seesList: false }, locale)).find((one) => one.id === id)
  if (!found?.yours || found.yours.isByPosition) redirect(href(found ? `/committees#${placeOf(id)}` : '/committees', place))
  const isLast = await isLastByCommittee(site, member, found)
  return (
    <Page title={<LocaleCommittees.LeaveQuestion committee={isolated(found.name)} />}>
      {isLast ? (
        <p>
          <LocaleCommittees.LeaveLast />
        </p>
      ) : (
        <p>
          <LocaleCommittees.LeaveNote /> <LocaleCommittees.LeaveBack joining={found.joining ?? 'unsaid'} />
        </p>
      )}
      <Stack row>
        {isLast ? null : (
          <form action={act.bind(null, place, { is: 'leave', whose: member.id, committee: id })}>
            <Button type="submit" variant="solid">
              <LocaleCommittees.Leave />
            </Button>
          </form>
        )}
        <Button render={<Link href={`/committees#${placeOf(id)}`} />} nativeButton={false}>
          <LocaleCommittees.Stay />
        </Button>
      </Stack>
    </Page>
  )
}

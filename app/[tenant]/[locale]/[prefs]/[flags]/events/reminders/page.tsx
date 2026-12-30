import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { away } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/reminders/actions'
import { sayWhetherMet, takeBack } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/tag/actions'
import { DidYouMeet, NotConfirmedYet } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/tag/_ui/Meetings'
import { href } from '@fairgarden/members/lib/href'
import { memberInStanding, type PageProps } from '@fairgarden/members/lib/member-page'
import { EventsPages } from '@fairgarden/members/lib/ui/Events'
import { Page } from '@fairgarden/members/lib/ui/Page'
import { Reminders } from '@fairgarden/members/lib/ui/Reminders'
import { WaitsForYou } from '@fairgarden/members/lib/ui/WaitsForYou'
import { waitsFor } from '@fairgarden/members/lib/waits'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.Reminders.text() }
}

/** All that waits for a member, each with what there is to do about it: here a reminder is put away, and somebody answered who says that they met. */
export default async function RemindersPage({ params, searchParams }: PageProps) {
  const { place, member } = await memberInStanding({ params, searchParams }, '/events/reminders')
  const all = await waitsFor(place.tenant)
  if (!all) {
    return (
      <Page title={<Locale.Reminders />}>
        <EventsPages at="reminders" />
        <p>
          <Locale.CannotShow />
        </p>
      </Page>
    )
  }
  const { reminders, claimed, met, ...waits } = all
  const again = href('/events/reminders', place)
  return (
    <Page title={<Locale.Reminders />}>
      <EventsPages at="reminders" />
      <WaitsForYou
        {...waits}
        reminders={
          <Reminders
            reminders={reminders}
            locale={place.locale ?? 'en'}
            away={(id, button) => (
              <form action={away.bind(null, place, id)}>
                <input type="hidden" name="whose" value={member.id} autoComplete="off" />
                {button}
              </form>
            )}
          />
        }
        meetings={<DidYouMeet claimed={claimed} action={sayWhetherMet.bind(null, place)} again={again} />}
      />
      <NotConfirmedYet met={met} action={takeBack.bind(null, place, 'reminders')} again={again} />
    </Page>
  )
}

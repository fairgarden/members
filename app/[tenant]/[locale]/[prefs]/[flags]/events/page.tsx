import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { memberInStanding, type PageProps } from '@fairgarden/members/lib/member-page'
import { AllReminders, EventsPages } from '@fairgarden/members/lib/ui/Events'
import { Page, Section } from '@fairgarden/members/lib/ui/Page'
import { waitsFor } from '@fairgarden/members/lib/waits'
import { ActivityList, genderOf } from './_ui/ActivityList'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.Events.text() }
}

/** What a member's first page has the first of, whole: what waits for them, and what they and the others did. */
export default async function EventsPage({ params, searchParams }: PageProps) {
  const { site, place, member } = await memberInStanding({ params, searchParams }, '/events')
  return (
    <Page title={<Locale.Events />}>
      <EventsPages at="all" />
      <Section title={<Locale.Reminders />}>
        <AllReminders waits={await waitsFor(place.tenant)} />
      </Section>
      <Section title={<Locale.Activity />}>
        <ActivityList site={site} place={place} member={member} gender={await genderOf(params)} />
      </Section>
    </Page>
  )
}

import type { Metadata } from 'next'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { memberInStanding, type PageProps } from '@fairgarden/members/lib/member-page'
import { EventsPages } from '@fairgarden/members/lib/ui/Events'
import { Page } from '@fairgarden/members/lib/ui/Page'
import { ActivityList, genderOf } from '../_ui/ActivityList'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.Activity.text() }
}

/** What a member and the others did in the last three months, the last of it first. */
export default async function ActivityPage({ params, searchParams }: PageProps) {
  const { site, place, member } = await memberInStanding({ params, searchParams }, '/events/activity')
  return (
    <Page title={<Locale.Activity />}>
      <EventsPages at="activity" />
      <ActivityList site={site} place={place} member={member} gender={await genderOf(params)} />
    </Page>
  )
}

import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { dayKept } from '@fairgarden/members/lib/home'
import { dayIn } from '@fairgarden/members/lib/hours-written'
import { href } from '@fairgarden/members/lib/href'
import { memberInStanding, type PageProps } from '@fairgarden/members/lib/member-page'
import { EventsPages } from '@fairgarden/members/lib/ui/Events'
import { Page } from '@fairgarden/members/lib/ui/Page'
import { ActivityList, genderOf } from '../../_ui/ActivityList'

type Params = PageProps['params'] & Promise<{ day: string }>

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.Activity.text() }
}

/** The same up to a day, by its address: `/events/activity/2026-05-19`. Of a day too long ago, as one kept for later can be, there is the newest instead. */
export default async function OlderActivityPage({ params }: { params: Params }) {
  const { day } = await params
  const until = dayKept(day)
  const { site, place, member } = await memberInStanding(params, until ? `/events/activity/${until}` : '/events/activity')
  if (!until) redirect(href('/events/activity', place))
  return (
    <Page title={<Locale.Activity />} lede={<Locale.UpTo day={dayIn(place.locale ?? 'en', until)} />}>
      <EventsPages at="activity" />
      <ActivityList site={site} place={place} member={member} gender={await genderOf(params)} until={until} />
    </Page>
  )
}

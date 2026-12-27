import { randomUUID } from 'node:crypto'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { isConfirmer } from '@fairgarden/members/lib/confirmer'
import { dayNow, yearOf } from '@fairgarden/members/lib/hours-written'
import { href, signInHref } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import { listAccess } from '@fairgarden/members/lib/list-access'
import { isAnswer, memberOf, type PageProps } from '@fairgarden/members/lib/member-page'
import { inStanding } from '@fairgarden/members/lib/standing'
import { Page } from '@fairgarden/members/lib/ui/Page'
import { viewerOf } from '@fairgarden/members/lib/viewer'
import { LocaleHours } from '../../_locales'
import { companionsOf } from '../../_ui/companions'
import { HoursForm } from '../../_ui/HoursForm'
import { log } from '../../actions'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.LogTogether.text() }
}

/** The form to log hours with, and one member picked in it who was there: from that member's page, or from their name tag. */
export default async function LogTogetherPage({ params }: { params: PageProps['params'] & Promise<{ id: string }> }) {
  const { tenant, locale, id } = await params
  const place = { tenant, locale }
  const page = `/hours/with/${encodeURIComponent(id)}`
  // As on the page of their hours: what they wrote is still here where their session ended.
  const [{ site, session }, isSent] = await Promise.all([viewerOf(tenant), isAnswer()])
  const member = !session && isSent ? undefined : (await memberOf(params, page)).member
  if (member && !inStanding(member) && !isSent) redirect(href('/hours', place))
  const [confirms, { isOpen }] = await Promise.all([isConfirmer(tenant), listAccess(tenant)])
  const people = member && inStanding(member) && isOpen ? await companionsOf(site.tenant, { sub: member.sub, confirms }, locale, id) : []
  // Nobody they can see there: the form without.
  if (member && !isSent && people[0]?.id !== id) redirect(href('/hours', place))
  return (
    <Page
      eyebrow={
        <TextLink render={<Link href="/hours" />}>
          <Locale.VolunteerHours />
        </TextLink>
      }
      title={<Locale.LogTogether />}
    >
      <HoursForm is="log" title={<LocaleHours.LogHours />} name={`with ${id}`} action={log.bind(null, place)} whose={member?.id ?? null} form={randomUUID()} people={people} withThem={people[0]?.id === id ? [id] : []} year={yearOf(dayNow())} isOver={member !== undefined && !inStanding(member)} signIn={signInHref(place, page)} again={href(page, place)} />
    </Page>
  )
}

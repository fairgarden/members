import { redirect } from 'next/navigation'
import { randomUUID } from 'node:crypto'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { confirmerOf } from '@fairgarden/members/lib/confirmer'
import { hoursIn, memberById, yearAt, yearsOf } from '@fairgarden/members/lib/hours'
import { dayNow, minutesOf, monthOf, yearIn, yearNow } from '@fairgarden/members/lib/hours-written'
import { href, signInHref, type Place } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import { calledBy } from '@fairgarden/members/lib/listing'
import { isAnswer, type PageProps } from '@fairgarden/members/lib/member-page'
import type { Member } from '@fairgarden/members/lib/members'
import { shareFor } from '@fairgarden/members/lib/policy'
import type { Site } from '@fairgarden/members/lib/site'
import { inStanding } from '@fairgarden/members/lib/standing'
import { HoursTotals } from '@fairgarden/members/lib/ui/HoursTotals'
import { Note, Page } from '@fairgarden/members/lib/ui/Page'
import { viewerOf } from '@fairgarden/members/lib/viewer'
import { LocaleHours } from '../_locales'
import { logFor } from '../actions'
import { Asked } from './Asked'
import { Entries } from './Entries'
import { columnOf } from './figures'
import { HoursForm } from './HoursForm'
import { Years } from './Years'

/** What there is of somebody's in a year. */
const recordOf = async (site: Site, theirs: Member, year: number, isNow: boolean) => {
  const entries = await hoursIn(site.tenant, theirs.sub, year)
  const [ofYear, ofMonth] = [minutesOf(entries), minutesOf(entries.filter(({ day }) => monthOf(day) === monthOf(dayNow())))]
  const [asksOfYear, asksOfMonth] = isNow ? await Promise.all([shareFor(site, theirs, 'year', ofYear), shareFor(site, theirs, 'month', ofMonth)]) : [[], []]
  return { entries, ofYear, ofMonth, share: { year: asksOfYear, month: asksOfMonth } }
}

/** A member's volunteer hours, for whoever may let people in: what they logged, and the form to log for somebody who does not. */
export async function RecordPage({ params, searchParams, id, year: segment }: PageProps & { id: string; year?: string }) {
  const { tenant, locale } = await params
  const place: Place = { tenant, locale }
  const thisYear = yearNow()
  const under = `/hours/member/${id}`
  const page = segment === undefined ? under : `${under}/${encodeURIComponent(segment)}`
  // Their session ended while they wrote for somebody: every word of it is still there, and nothing of the member's.
  const [{ session }, isSent] = await Promise.all([viewerOf(tenant), isAnswer()])
  const { site, member } = !session && isSent ? { site: undefined, member: undefined } : await confirmerOf({ params, searchParams }, page)
  const theirs = site && (await memberById(site.tenant, id))
  if (site && !theirs) redirect(href('/hours/everyone', place))
  const years = theirs ? await yearsOf(site.tenant, theirs.sub) : []
  const year = segment === undefined ? thisYear : yearAt(segment, thisYear, years)
  if (year === undefined) redirect(href(under, place))
  const isNow = year === thisYear
  // Their own is where they log it.
  if (theirs && theirs.sub === member.sub) redirect(href(isNow ? '/hours' : `/hours/${year}`, place))
  const record = theirs && (await recordOf(site, theirs, year, isNow))
  const isOnHold = theirs !== undefined && !inStanding(theirs)
  const name = theirs ? calledBy(theirs) : null
  return (
    <Page
      eyebrow={
        <TextLink render={<Link href={isNow ? '/hours/everyone' : `/hours/everyone/${year}`} />}>
          <Locale.EveryonesHours />
        </TextLink>
      }
      title={!record ? <Locale.VolunteerHours /> : name === null ? <Locale.NoName /> : <bdi>{name}</bdi>}
      lede={!record ? undefined : isNow ? <Locale.VolunteerHours /> : <LocaleHours.HoursInYear year={yearIn(locale, year)} />}
    >
      {record ? <HoursTotals columns={isNow ? [columnOf(locale, <Locale.ThisMonth />, record.ofMonth), columnOf(locale, <Locale.ThisYear />, record.ofYear)] : [columnOf(locale, yearIn(locale, year), record.ofYear)]} /> : null}
      {record && isNow ? <Asked {...record.share} locale={locale} isTheirs /> : null}
      {isOnHold && isNow ? (
        <Note>
          <LocaleHours.TheirsOnHold />
        </Note>
      ) : null}
      {isNow && (!isOnHold || isSent) ? (
        <HoursForm
          is="log-for"
          title={<LocaleHours.LogForThem />}
          note={<LocaleHours.LogForThemNote />}
          name={`for ${id}`}
          action={logFor.bind(null, place, id)}
          whose={member?.id ?? null}
          form={randomUUID()}
          year={year}
          isOver={isOnHold}
          signIn={signInHref(place, page)}
          again={href(page, place)}
        />
      ) : null}
      {record ? <Entries entries={record.entries} title={<LocaleHours.WhatWasLogged />} nothing={<LocaleHours.NothingThen />} locale={locale} /> : null}
      {record ? <Years years={years} shown={year} thisYear={thisYear} under={under} locale={locale} /> : null}
    </Page>
  )
}

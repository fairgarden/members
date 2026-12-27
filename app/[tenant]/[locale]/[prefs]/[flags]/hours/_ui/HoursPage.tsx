import { redirect } from 'next/navigation'
import { randomUUID } from 'node:crypto'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { isConfirmer } from '@fairgarden/members/lib/confirmer'
import { askedOf, digestOf, hoursIn, struckLately, yearAt, yearsOf, type Entry } from '@fairgarden/members/lib/hours'
import { clockIn, dayIn, dayNow, lengthIn, minutesOf, monthOf, yearIn, yearOf } from '@fairgarden/members/lib/hours-written'
import { href, signInHref, type Place } from '@fairgarden/members/lib/href'
import { listAccess } from '@fairgarden/members/lib/list-access'
import { listingFor } from '@fairgarden/members/lib/listing'
import { isAnswer, memberOf, type PageProps } from '@fairgarden/members/lib/member-page'
import type { Member } from '@fairgarden/members/lib/members'
import { shareFor } from '@fairgarden/members/lib/policy'
import type { Site } from '@fairgarden/members/lib/site'
import { inStanding } from '@fairgarden/members/lib/standing'
import { HoursTotals } from '@fairgarden/members/lib/ui/HoursTotals'
import { HoursWays, LOG_ID } from '@fairgarden/members/lib/ui/HoursWays'
import { Note, Page } from '@fairgarden/members/lib/ui/Page'
import { viewerOf } from '@fairgarden/members/lib/viewer'
import { LocaleHours } from '../_locales'
import { answer, log } from '../actions'
import { Asked } from './Asked'
import { Asks } from './Asks'
import { Entries, Strikes } from './Entries'
import { columnOf } from './figures'
import { HoursForm, type Companion } from './HoursForm'
import styles from './hours.module.css'
import { Years } from './Years'

/** Everything a member's own page says of them. */
const theirsIn = async (site: Site, place: Place, member: Member, locale: string, year: number, thisYear: number) => {
  const isNow = year === thisYear
  const [entries, confirms, { isOpen }] = await Promise.all([hoursIn(site.tenant, member.sub, year), isConfirmer(place.tenant), listAccess(place.tenant)])
  const [ofYear, ofMonth] = [minutesOf(entries), minutesOf(entries.filter(({ day }) => monthOf(day) === monthOf(dayNow())))]
  const [asked, struck, ofYearAsks, ofMonthAsks, people] = await Promise.all([
    isNow && inStanding(member) ? askedOf(site.tenant, member.sub) : [],
    isNow ? struckLately(site.tenant, member.sub) : [],
    isNow ? shareFor(site, member, 'year', ofYear) : [],
    isNow ? shareFor(site, member, 'month', ofMonth) : [],
    // Whom they see there, and can name: nobody, where it is closed to them.
    isNow && isOpen && inStanding(member) ? listingFor(site.tenant, { sub: member.sub, confirms, seesList: true }, locale) : undefined,
  ])
  const companions = (people?.people ?? []).flatMap(({ id, name, isYou }): Companion[] => (isYou || name === null ? [] : [{ id, name }]))
  return { entries, confirms, ofYear, ofMonth, asked, struck, share: { year: ofYearAsks, month: ofMonthAsks }, companions }
}

/** What was struck of somebody's lately, or put back, over the rest: they may have logged it months ago. */
function Lately({ entries, locale, isBack = false }: { entries: readonly Entry[]; locale: string; isBack?: boolean }) {
  if (entries.length === 0) return null
  return (
    <Alert
      status={isBack ? 'info' : 'warning'}
      statusLabel={isBack ? <Locale.StatusInformation /> : <Locale.StatusWarning />}
      title={isBack ? <LocaleHours.BackLately back={entries.length} /> : <LocaleHours.StruckLately struck={entries.length} />}
    >
      {entries.map((entry) => (
        <span key={entry.id}>
          <bdi>{entry.what}</bdi> ({dayIn(locale, entry.day)}, {lengthIn(locale, entry.minutes)}). <Strikes {...entry} />{' '}
        </span>
      ))}
    </Alert>
  )
}

/**
 * A member's volunteer hours, in this year or an earlier one: how they stand,
 * what waits for their answer, the form, and what they logged. Theirs alone,
 * and those of whoever may let people in, who has a page of its own for it.
 */
export async function HoursPage({ params, year: segment }: { params: PageProps['params']; year?: string }) {
  const { tenant, locale } = await params
  const place: Place = { tenant, locale }
  const thisYear = yearOf(dayNow())
  // Their session ended while they wrote. Sent to sign in, as anybody else is, they would lose every word of it.
  const [{ site, session, member: viewer }, isSent] = await Promise.all([viewerOf(tenant), isAnswer()])
  const years = viewer ? await yearsOf(site.tenant, viewer.sub) : []
  const year = segment === undefined ? thisYear : yearAt(segment, thisYear, years)
  if (year === undefined) redirect(href('/hours', place))
  const isNow = year === thisYear
  const page = isNow ? '/hours' : `/hours/${year}`
  const member = !session && isNow && isSent ? undefined : (await memberOf(params, page)).member
  const theirs = member && (await theirsIn(site, place, member, locale, year, thisYear))
  const [signIn, again] = [signInHref(place, page), href(page, place)]
  const isOnHold = member !== undefined && !inStanding(member)
  // Each form is in the same place on the page whoever is here: React finds by that which one an answer is for.
  return (
    <Page title={isNow ? <Locale.VolunteerHours /> : <LocaleHours.HoursInYear year={yearIn(locale, year)} />} lede={isNow ? <Locale.HoursLede /> : undefined}>
      {isNow ? (
        <div className={styles.notOnPaper}>
          <HoursWays logs={!isOnHold} confirms={theirs?.confirms === true} />
        </div>
      ) : null}
      {theirs ? (
        <HoursTotals columns={isNow ? [columnOf(locale, <Locale.ThisMonth />, theirs.ofMonth), columnOf(locale, <Locale.ThisYear />, theirs.ofYear)] : [columnOf(locale, yearIn(locale, year), theirs.ofYear)]} />
      ) : null}
      <Lately entries={(theirs?.struck ?? []).filter(({ struckAt }) => struckAt)} locale={locale} />
      <Lately entries={(theirs?.struck ?? []).filter(({ struckAt }) => !struckAt)} locale={locale} isBack />
      {theirs && isNow ? <Asked {...theirs.share} locale={locale} /> : null}
      {isNow ? (
        <Asks
          asks={(theirs?.asked ?? []).map(({ id, by, ...entry }) => ({
            id,
            by,
            drawn: digestOf(entry),
            day: dayIn(locale, entry.day),
            start: entry.startedAt && clockIn(locale, entry.startedAt),
            length: lengthIn(locale, entry.minutes),
            minutes: entry.minutes,
            kind: entry.kind,
            what: entry.what,
          }))}
          action={answer.bind(null, place)}
          whose={member?.id ?? null}
          signIn={signIn}
          again={again}
        />
      ) : null}
      {isOnHold && isNow ? (
        <Note>
          <LocaleHours.OnHold />
        </Note>
      ) : null}
      {isNow && (!isOnHold || isSent) ? (
        <HoursForm is="log" title={<span id={LOG_ID}><LocaleHours.LogHours /></span>} name="log" action={log.bind(null, place)} whose={member?.id ?? null} form={randomUUID()} people={theirs?.companions} year={year} isOver={isOnHold} signIn={signIn} again={again} />
      ) : null}
      {theirs ? <Entries entries={theirs.entries} title={<LocaleHours.WhatYouLogged />} nothing={isNow && !isOnHold ? <LocaleHours.NothingYet /> : <LocaleHours.NothingThen />} locale={locale} /> : null}
      {theirs ? <Years years={years} shown={year} thisYear={thisYear} under="/hours" locale={locale} /> : null}
    </Page>
  )
}

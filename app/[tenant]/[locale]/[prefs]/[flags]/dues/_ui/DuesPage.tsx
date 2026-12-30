import { redirect } from 'next/navigation'
import { Button } from '@fairgarden/design/actions/button'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { Years } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/hours/_ui/Years'
import { askOf, duesStandOf, duesYears, waysNow } from '@fairgarden/members/lib/dues'
import { yearAt } from '@fairgarden/members/lib/hours'
import { dayIn, yearIn, yearNow, yearOf } from '@fairgarden/members/lib/hours-written'
import { href, signInHref, type Place } from '@fairgarden/members/lib/href'
import { isKeeper, owingOf } from '@fairgarden/members/lib/keeper'
import { Link } from '@fairgarden/members/lib/link'
import { isAnswer, type PageProps } from '@fairgarden/members/lib/member-page'
import { Note, Page, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { viewerOf } from '@fairgarden/members/lib/viewer'
import { LocaleDues } from '../_locales'
import { ask, takeBack } from '../actions'
import { AskForm } from './AskForm'
import { HowTheyPay } from './HowTheyPay'
import { Records, Said } from './Said'
import { NothingDue, Parts } from './Ways'
import styles from './dues.module.css'

/** A member's own dues in a year: what the documents say of them, what is recorded, and a way to say that they are too much. */
export async function DuesPage({ params, searchParams, year: segment }: PageProps & { year?: string }) {
  const { tenant, locale } = await params
  const place: Place = { tenant, locale }
  const path = segment === undefined ? '/dues' : `/dues/${encodeURIComponent(segment)}`
  // Their session ended while they wrote: every word of it is still there, and nothing that was recorded.
  const [{ session }, isSent] = await Promise.all([viewerOf(tenant), isAnswer()])
  const found = !session && isSent ? undefined : await owingOf({ params, searchParams }, path)
  const thisYear = yearNow()
  const years = found ? await duesYears(found.site.tenant, found.member.sub) : []
  const year = segment === undefined ? thisYear : yearAt(segment, thisYear, years)
  if (year === undefined) redirect(href('/dues', place))
  const isNow = year === thisYear
  const [theirs, asked, keeps] = found ? await Promise.all([duesStandOf(found.site.tenant, found.member, found.said, year), askOf(found.site.tenant, found.member.sub, year), isKeeper(tenant)]) : [undefined, undefined, false]
  const isSettled = ['paid', 'waived'].includes(theirs?.stand.state ?? 'none')
  const ways = found ? waysNow(found.said, year) : []
  return (
    <Page
      eyebrow={
        isNow ? undefined : (
          <TextLink render={<Link href="/dues" />}>
            <Locale.Dues />
          </TextLink>
        )
      }
      title={isNow ? <Locale.Dues /> : <LocaleDues.DuesInYear year={yearIn(locale, year)} />}
      lede={isNow ? <Locale.DuesLede /> : undefined}
    >
      {keeps ? (
        <Stack row>
          <Button render={<Link href="/dues/everyone" />} nativeButton={false}>
            <Locale.SeeEveryonesDues />
          </Button>
        </Stack>
      ) : null}
      {found && isNow ? (
        <Section title={<LocaleDues.ThisYears />}>
          <Said said={found.said} joinedThisYear={yearOf(found.member.joinedAt.toISOString()) === year} keeps={keeps} />
          <NothingDue month={theirs?.stand.next} locale={locale} />
        </Section>
      ) : null}
      {found && theirs && (ways.length > 0 || theirs.way) ? (
        <Section title={<LocaleDues.HowYouPay />}>
          {/* A year that is over is as it was. */}
          <HowTheyPay ways={ways} way={theirs.way} picked={theirs.picked} joinedAt={found.member.joinedAt} year={year} id={null} whose={found.member.id} isRecorded={!isNow || (theirs.records.length > 0 && !keeps)} place={place} path={path} asks={<LocaleDues.HowWillYouPay />} />
        </Section>
      ) : null}
      {theirs ? (
        <Section title={<LocaleDues.WhatIsRecorded />}>
          <Parts stand={theirs.stand} locale={locale} isTheirs />
          <Records records={theirs.records} locale={locale} isFolded={theirs.stand.parts.length > 0} />
          <Note>{theirs.records.length === 0 ? <LocaleDues.NothingRecorded /> : <LocaleDues.IsWrong />}</Note>
        </Section>
      ) : null}
      {/* What was asked in a year that is over is there until it is settled, or taken back. */}
      {(isNow && !isSettled) || asked ? (
        <Section title={<LocaleDues.HardToPay />}>
          {asked ? (
            <form action={takeBack.bind(null, place, year)}>
              <Stack tight>
                <p>
                  <LocaleDues.YouAsked day={dayIn(locale, asked.at.toISOString().slice(0, 10))} />
                </p>
                <Note>
                  <LocaleDues.UntilSettled />
                </Note>
                <Stack row>
                  <input type="hidden" name="whose" value={found?.member.id ?? ''} autoComplete="off" />
                  <Button type="submit" variant="text">
                    <LocaleDues.TakeBack />
                  </Button>
                </Stack>
              </Stack>
            </form>
          ) : null}
          {isNow ? (
            <AskForm
              action={ask.bind(null, place, year)}
              year={year}
              locale={locale}
              whose={found?.member.id ?? null}
              words={asked?.words ?? ''}
              relief={
                <div className={styles.said}>
                  <p className={styles.words}>
                    <LocaleDues.HardToPayNote />
                  </p>
                  {found?.said.relief ? (
                    <p className={styles.words}>
                      <LocaleDues.Relief says={found.said.relief} />
                    </p>
                  ) : null}
                </div>
              }
              signIn={signInHref(place, path)}
              again={href(path, place)}
            />
          ) : null}
        </Section>
      ) : null}
      {found ? <Years years={years} shown={year} thisYear={thisYear} under="/dues" locale={locale} /> : null}
    </Page>
  )
}

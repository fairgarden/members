import { redirect } from 'next/navigation'
import { setImmediate } from 'node:timers/promises'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Button } from '@fairgarden/design/actions/button'
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeaderCell, TableRow } from '@fairgarden/design/data/table'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { confirmerOf } from '@fairgarden/members/lib/confirmer'
import { everybodysHours, yearAt, yearsOf, type Tallied } from '@fairgarden/members/lib/hours'
import { dayIn, dayNow, lengthIn, monthOf, yearIn, yearNow } from '@fairgarden/members/lib/hours-written'
import { href } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { shareFor } from '@fairgarden/members/lib/policy'
import { shareIn, type ShareAsk } from '@fairgarden/members/lib/shares'
import type { Site } from '@fairgarden/members/lib/site'
import { inStanding } from '@fairgarden/members/lib/standing'
import { StatusBadge } from '@fairgarden/members/lib/ui/MembershipFacts'
import { Note, Page, Stack } from '@fairgarden/members/lib/ui/Page'
import { RequirementState } from '@fairgarden/members/lib/ui/Requirements'
import figures from '@fairgarden/members/lib/ui/hours-totals.module.css'
import { LocaleHours } from '../_locales'
import styles from './hours.module.css'
import { Years } from './Years'

/** Each member with how their share stands. Two with as many hours stand alike, and are asked about once. */
const withShares = async (site: Site, people: readonly Tallied[]): Promise<{ person: Tallied; share: ReturnType<typeof shareIn>; asks: readonly ShareAsk[] | undefined }[]> => {
  const asked = new Map<string, ShareAsk[] | undefined>()
  const rows = []
  for (const person of people) {
    const { status, year } = person
    const key = `${status} ${year.open} ${year.work}`
    if (!asked.has(key)) {
      asked.set(key, await shareFor(site, person, 'year', year))
      // The rules run where every other request does: they give way to those between one member and the next.
      await setImmediate()
    }
    rows.push({ person, share: shareIn(asked.get(key)), asks: asked.get(key) })
  }
  return rows
}

/** Everybody's volunteer hours, for whoever may let people in: a table to take to a meeting, and the way to each member's record. */
export async function EveryonePage({ params, searchParams, year: segment }: PageProps & { year?: string }) {
  const { locale } = await params
  const { site, place, member } = await confirmerOf({ params, searchParams }, segment === undefined ? '/hours/everyone' : `/hours/everyone/${encodeURIComponent(segment)}`)
  const today = dayNow()
  const thisYear = yearNow()
  const years = await yearsOf(site.tenant)
  const year = segment === undefined ? thisYear : yearAt(segment, thisYear, years)
  if (year === undefined) redirect(href('/hours/everyone', place))
  const isNow = year === thisYear
  const people = await everybodysHours(site.tenant, member, locale, year, monthOf(today))
  const rows = isNow ? await withShares(site, people) : people.map((person) => ({ person, share: undefined, asks: [] as readonly ShareAsk[] }))
  // By name, as they come; and those with something left over the others.
  const inOrder = [...rows.filter(({ share }) => share === 'left'), ...rows.filter(({ share }) => share !== 'left')]
  // Something is asked of a year that hours have to do with, whether or not it can be told how that stands.
  const isAsked = rows.some(({ asks }) => asks?.some(({ state }) => state !== 'unkept'))
  const isUnchecked = rows.some(({ asks }) => asks === undefined)
  // Of anybody: what one has done for certain can turn on something for the next.
  const unkept = [...new Set(rows.flatMap(({ asks }) => (asks ?? []).filter(({ state, unkept: by }) => state === 'unkept' || state === 'depends' || by.length > 0)).flatMap(({ words }) => words ?? []))]
  const said = (minutes: number) => lengthIn(locale, minutes, 'narrow')
  const at = (id: string, isYou: boolean) => (isYou ? (isNow ? '/hours' : `/hours/${year}`) : `/hours/member/${id}${isNow ? '' : `/${year}`}`)
  return (
    <Page
      title={<Locale.EveryonesHours />}
      lede={
        <span className={styles.notOnPaper}>
          <Locale.EveryonesHoursLede />
        </span>
      }
    >
      {isUnchecked ? <Alert status="warning" statusLabel={<Locale.StatusWarning />} title={<Locale.Unchecked />} /> : null}
      {rows.some(({ share }) => share === 'left') ? (
        <div className={styles.notOnPaper}>
          <Stack row>
            <Button render={<Link href="/reminders/hours" />} nativeButton={false}>
              <Locale.SendReminder />
            </Button>
          </Stack>
        </div>
      ) : null}
      <Table
        strategy="scroll"
        density="compact"
        notes={
          isAsked ? (
            <>
              <LocaleHours.LeftFirst />
              {rows.some(({ share }) => share === undefined) ? (
                <>
                  {' '}
                  <LocaleHours.ShareUnknown />
                </>
              ) : null}
              {unkept.length > 0 ? (
                <>
                  {' '}
                  <LocaleHours.ShareNote /> <bdi>{unkept.join(' ')}</bdi>
                </>
              ) : null}
            </>
          ) : undefined
        }
      >
        <TableCaption note={isNow ? <Locale.AsOf day={dayIn(locale, today)} /> : undefined}>
          <LocaleHours.HoursInYear year={yearIn(locale, year)} />
        </TableCaption>
        <TableHead>
          {isNow ? (
            <TableRow>
              <td />
              <TableHeaderCell colSpan={2} scope="colgroup" className={figures.figures}>
                <Locale.ThisMonth />
              </TableHeaderCell>
              <TableHeaderCell colSpan={2} scope="colgroup" className={figures.figures}>
                <Locale.ThisYear />
              </TableHeaderCell>
              {isAsked ? <td /> : null}
            </TableRow>
          ) : null}
          <TableRow>
            <TableHeaderCell className={figures.heading}>
              <Locale.Name />
            </TableHeaderCell>
            {(isNow ? ['month', 'year'] : ['year']).flatMap((of) => [
              <TableHeaderCell key={`${of} open`} className={figures.figures}>
                <LocaleHours.OpenShort />
              </TableHeaderCell>,
              <TableHeaderCell key={`${of} work`} className={figures.figures}>
                <Locale.OtherWork />
              </TableHeaderCell>,
            ])}
            {isAsked ? (
              <TableHeaderCell className={figures.heading}>
                <LocaleHours.Share />
              </TableHeaderCell>
            ) : null}
          </TableRow>
        </TableHead>
        <TableBody>
          {inOrder.map(({ person: { id, name, status, isYou, month, year: ofYear }, share }) => (
            <TableRow key={id}>
              <TableHeaderCell scope="row">
                {/* Not asked for ahead of time: there can be a thousand. */}
                <TextLink render={<Link href={at(id, isYou)} prefetch={false} />}>{name === null ? <Locale.NoName /> : <bdi>{name}</bdi>}</TextLink>
                {inStanding({ status }) ? null : (
                  <>
                    {' '}
                    <StatusBadge status={status} gender="other" />
                  </>
                )}
              </TableHeaderCell>
              {(isNow ? [month, ofYear] : [ofYear]).flatMap(({ open, work }, index) => [
                <TableCell key={`${index} open`} numeric>
                  {said(open)}
                </TableCell>,
                <TableCell key={`${index} work`} numeric>
                  {said(work)}
                </TableCell>,
              ])}
              {isAsked ? <TableCell className={styles.share}>{share === undefined ? '—' : <RequirementState met={share === 'met'} />}</TableCell> : null}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Years years={years} shown={year} thisYear={thisYear} under="/hours/everyone" locale={locale} />
      <div className={styles.notOnPaper}>
        <Note>
          <LocaleHours.PrintNote />
        </Note>
      </div>
    </Page>
  )
}

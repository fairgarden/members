import { redirect } from 'next/navigation'
import { Button } from '@fairgarden/design/actions/button'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeaderCell, TableRow } from '@fairgarden/design/data/table'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { Years } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/hours/_ui/Years'
import { askingBefore, duesYears, everybodysDues, sumOfDues, type Owed } from '@fairgarden/members/lib/dues'
import { yearAt } from '@fairgarden/members/lib/hours'
import { monthsNamed, nextDue, shownOf } from '@fairgarden/members/lib/dues-ways'
import { moneyIn, sumsOf } from '@fairgarden/members/lib/dues-written'
import { dayIn, dayNow, yearIn, yearNow } from '@fairgarden/members/lib/hours-written'
import { href } from '@fairgarden/members/lib/href'
import { keeperOf } from '@fairgarden/members/lib/keeper'
import { Link } from '@fairgarden/members/lib/link'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { newcomersTime } from '@fairgarden/members/lib/policy'
import { DuesStands } from '@fairgarden/members/lib/ui/DuesState'
import { Note, Page, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { LocaleDues } from '../_locales'
import { NothingDue } from './Ways'
import styles from './dues.module.css'

/** All of it together, by its currency, and what was no money in its own words. */
const muchOf = (paid: Owed['paid'], locale: string): string =>
  [...sumsOf(paid.flatMap(({ thousandths, currency }) => (thousandths === null ? [] : [{ thousandths, currency }]))).map((sum) => moneyIn(locale, sum)), ...paid.flatMap(({ thousandths, amount }) => (thousandths === null && amount !== null ? [amount] : []))].join(' + ')

const hasPaid = ({ stand: { state } }: Owed): boolean => state === 'paid' || state === 'so-far'

/** Everybody's dues in a year, for whoever keeps the record: a table to take to a meeting, and the way to each member's. Of nobody does it say more than their name. On paper there is only who has paid, or paid so far, and not by which way, with how many they are and what they paid. Nobody else is there: a name with nothing beside it would say that they have not. */
export async function EveryonePage({ params, searchParams, year: segment }: PageProps & { year?: string }) {
  const { locale } = await params
  const { site, place, said } = await keeperOf({ params, searchParams }, segment === undefined ? '/dues/everyone' : `/dues/everyone/${encodeURIComponent(segment)}`)
  const thisYear = yearNow()
  const years = await duesYears(site.tenant)
  const year = segment === undefined ? thisYear : yearAt(segment, thisYear, years)
  if (year === undefined) redirect(href('/dues/everyone', place))
  const isNow = year === thisYear
  const under = isNow ? '' : `/${year}`
  const [people, before] = await Promise.all([everybodysDues(site.tenant, said, newcomersTime(site), locale, year), isNow ? askingBefore(site.tenant, year) : []])
  // What was asked in a year that is over stays here until it is settled.
  const asking = [...people.filter(({ isAsking }) => isAsking).map((person) => ({ ...person, year })), ...before]
  const paid = people.filter(hasPaid)
  const sum = sumOfDues(paid)
  const linked = ({ id, name }: { id: string; name: string | null }, of = year) => <TextLink render={<Link href={`/dues/member/${id}${of === thisYear ? '' : `/${of}`}`} prefetch={false} />}>{name === null ? <Locale.NoName /> : <bdi>{name}</bdi>}</TextLink>
  const stateOf = ({ stand }: (typeof people)[number]) => (
    <>
      <DuesStands {...shownOf(stand)} countClassName={styles.notOnPaper} />
      {/* Said of whoever pays in parts, for whoever keeps the record to talk to. */}
      {stand.parts.length > 0 && stand.left.length > 0 ? (
        <span className={`${styles.left} ${styles.notOnPaper}`}>
          <LocaleDues.MonthsLeft months={monthsNamed(locale, stand.left)} />
        </span>
      ) : null}
    </>
  )
  return (
    <Page
      title={<Locale.EveryonesDues />}
      lede={
        <span className={styles.notOnPaper}>
          <Locale.EveryonesDuesLede />
        </span>
      }
    >
      <div className={styles.notOnPaper}>
        <Stack row>
          <Button render={<Link href={`/dues/totals${under}`} />} nativeButton={false}>
            <Locale.SeeTotals />
          </Button>
          {isNow ? (
            <Button render={<Link href="/reminders/dues" />} nativeButton={false}>
              <Locale.SendReminder />
            </Button>
          ) : null}
        </Stack>
      </div>
      {asking.length > 0 ? (
        <div className={styles.notOnPaper}>
          <Section title={<LocaleDues.Asks />}>
            <ul className={styles.asking}>
              {asking.map((person) => (
                <li key={`${person.id} ${person.year}`}>
                  {linked(person, person.year)}
                  {person.year === year ? null : ` (${yearIn(locale, person.year)})`}
                </li>
              ))}
            </ul>
          </Section>
        </div>
      ) : null}
      <NothingDue month={isNow ? nextDue(people.map(({ stand }) => stand)) : undefined} locale={locale} />
      <Table strategy="scroll" density="compact">
        <TableCaption note={isNow ? <Locale.AsOf day={dayIn(locale, dayNow())} /> : undefined}>
          <LocaleDues.DuesInYear year={yearIn(locale, year)} />
        </TableCaption>
        <TableHead>
          <TableRow>
            <TableHeaderCell>
              <Locale.Name />
            </TableHeaderCell>
            <TableHeaderCell className={styles.beside}>
              <Locale.Dues />
            </TableHeaderCell>
            <TableHeaderCell className={styles.notOnPaper}>
              <LocaleDues.HowMuchShort />
            </TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {people.map((person) => (
            <TableRow key={person.id} className={hasPaid(person) ? undefined : styles.notOnPaper}>
              <TableHeaderCell scope="row">
                {linked(person)}
                <span className={`${styles.state} ${styles.under}`}>{stateOf(person)}</span>
              </TableHeaderCell>
              <TableCell className={`${styles.state} ${styles.beside}`}>{stateOf(person)}</TableCell>
              <TableCell className={styles.notOnPaper}>
                <bdi>{muchOf(person.paid, locale)}</bdi>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className={styles.onPaper}>
        <LocaleDues.NamedHere count={paid.length} />
        {sum.amounts.length > 0 ? (
          <>
            {' '}
            <LocaleDues.PaidByThem sum={sumsOf(sum.amounts).map((one) => moneyIn(locale, one)).join(' + ')} />
          </>
        ) : null}
        {sum.isMore ? (
          <>
            {' '}
            <LocaleDues.NotInSum />
          </>
        ) : null}
      </p>
      <Years years={years} shown={year} thisYear={thisYear} under="/dues/everyone" locale={locale} />
      <div className={styles.notOnPaper}>
        <Note>
          <LocaleDues.PrintNote />
        </Note>
      </div>
    </Page>
  )
}

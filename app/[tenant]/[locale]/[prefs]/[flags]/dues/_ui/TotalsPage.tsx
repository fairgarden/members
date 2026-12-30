import { redirect } from 'next/navigation'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeaderCell, TableRow } from '@fairgarden/design/data/table'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { duesYears, everybodysDues, sumOfDues } from '@fairgarden/members/lib/dues'
import { moneyIn, sumsOf } from '@fairgarden/members/lib/dues-written'
import { yearAt } from '@fairgarden/members/lib/hours'
import { dayIn, dayNow, yearIn, yearNow } from '@fairgarden/members/lib/hours-written'
import { href } from '@fairgarden/members/lib/href'
import { keeperOf } from '@fairgarden/members/lib/keeper'
import { Link } from '@fairgarden/members/lib/link'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { newcomersTime } from '@fairgarden/members/lib/policy'
import { DuesStateName } from '@fairgarden/members/lib/ui/DuesState'
import { Page } from '@fairgarden/members/lib/ui/Page'
import { formattingLocale } from '@fairgarden/localization/locale'
import { LocaleDues } from '../_locales'
import styles from './dues.module.css'

/** What a year's dues come to, for a meeting where nobody is to be named: the sum, and how many have paid. That somebody has not, or has another arrangement, would be somebody. */
export async function TotalsPage({ params, searchParams, year: segment }: PageProps & { year?: string }) {
  const { locale } = await params
  const { site, place, said } = await keeperOf({ params, searchParams }, segment === undefined ? '/dues/totals' : `/dues/totals/${encodeURIComponent(segment)}`)
  const thisYear = yearNow()
  const year = segment === undefined ? thisYear : yearAt(segment, thisYear, await duesYears(site.tenant))
  if (year === undefined) redirect(href('/dues/totals', place))
  const isNow = year === thisYear
  const { paid, soFar, amounts, isMore } = sumOfDues(await everybodysDues(site.tenant, said, newcomersTime(site), locale, year))
  const number = new Intl.NumberFormat(formattingLocale(locale))
  return (
    <Page
      eyebrow={
        <span className={styles.notOnPaper}>
          <TextLink render={<Link href={isNow ? '/dues/everyone' : `/dues/everyone/${year}`} />}>
            <Locale.EveryonesDues />
          </TextLink>
        </span>
      }
      title={<LocaleDues.DuesInYear year={yearIn(locale, year)} />}
    >
      <Table strategy="scroll" density="compact" notes={isMore ? <LocaleDues.NotInSum /> : undefined}>
        <TableCaption note={isNow ? <Locale.AsOf day={dayIn(locale, dayNow())} /> : undefined}>
          <LocaleDues.WithoutNames />
        </TableCaption>
        <TableHead>
          <TableRow>
            <TableHeaderCell>
              <Locale.Dues />
            </TableHeaderCell>
            <TableHeaderCell>
              <Locale.Members />
            </TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {[{ state: 'paid' as const, count: paid }, ...(soFar > 0 || said.ways.some(({ isWhole }) => !isWhole) ? [{ state: 'so-far' as const, count: soFar }] : [])].map(({ state, count }) => (
            <TableRow key={state}>
              <TableHeaderCell scope="row" className={styles.state}>
                <DuesStateName state={state} />
              </TableHeaderCell>
              <TableCell>{number.format(count)}</TableCell>
            </TableRow>
          ))}
          <TableRow>
            <TableHeaderCell scope="row">
              <LocaleDues.PaidInAll />
            </TableHeaderCell>
            <TableCell>
              <bdi>{sumsOf(amounts).map((sum) => moneyIn(locale, sum)).join(' + ') || number.format(0)}</bdi>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </Page>
  )
}

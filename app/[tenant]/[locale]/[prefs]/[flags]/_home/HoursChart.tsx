'use client'

import type { ReactNode } from 'react'
import { Chart } from '@fairgarden/design/data/chart'
import { useText } from '@fairgarden/localization/locale'
import type { Together } from '@fairgarden/members/lib/home'
import { lengthIn, monthNamed, monthShort } from '@fairgarden/members/lib/hours-written'
import { useLocale } from '@fairgarden/members/lib/link'
import { Locale } from '../_locales'

/** What the two have in common: hours by month, by the month's name, and what was most. A month of null is left out, and has no number in the table under the picture either. */
function Months({ kind, months, hours, caption }: { kind: 'bar' | 'line'; months: readonly { name: string; minutes: number | null }[]; hours: string; caption: ReactNode }) {
  const locale = useLocale()
  const [month, show, hide] = [useText(Locale.ColumnMonth), useText(Locale.ShowTable), useText(Locale.HideTable)]
  return (
    <Chart
      kind={kind}
      // At the end of a line its name would take half of a phone. It is over it.
      labels={kind === 'bar'}
      height={kind === 'line' ? 240 : undefined}
      data={months.map(({ name, minutes }) => ({ month: name, hours: minutes === null ? null : minutes / 60 }))}
      categoryKey="month"
      categoryLabel={month}
      series={[{ key: 'hours', name: hours }]}
      caption={caption}
      formatValue={(value) => lengthIn(locale, Math.round(value * 60), 'narrow')}
      tableLabel={show}
      tableOpenLabel={hide}
    />
  )
}

const mostOf = <One extends { minutes: number | null }>(months: readonly One[]): One => months.reduce((most, one) => ((one.minutes ?? 0) > (most.minutes ?? 0) ? one : most))

/** Somebody's own hours in a year, from January on: a bar for each month, which has room for its name on a phone. */
export function YourMonths({ months }: { /** In minutes. */ months: readonly number[] }) {
  const locale = useLocale()
  const all = months.map((minutes, at) => ({ name: monthNamed(locale, at + 1), minutes }))
  const most = mostOf(all)
  return <Months kind="bar" months={all} hours={useText(Locale.ColumnHours)} caption={<Locale.YourBusiest month={most.name} length={lengthIn(locale, most.minutes)} />} />
}

/** About how long everybody took together, as a line: a month that is left out is a gap in it. */
export function EverybodysMonths({ months }: { months: readonly Together[] }) {
  const locale = useLocale()
  const nth = ({ month }: Together) => Number(month.slice(5))
  const most = mostOf(months)
  const length = useText(Locale.AboutLength, { length: lengthIn(locale, most.minutes ?? 0) })
  return (
    <Months
      kind="line"
      months={months.map((one) => ({ name: monthShort(locale, nth(one)), minutes: one.minutes }))}
      hours={useText(Locale.ColumnAboutHours)}
      caption={<Locale.TheirBusiest month={monthNamed(locale, nth(most))} length={length} />}
    />
  )
}

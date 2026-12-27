import { amountsOf, monthsNamed, partsOf, spanOf, type KeptWay, type Stand, type Way } from '@fairgarden/members/lib/dues-ways'
import { moneyIn } from '@fairgarden/members/lib/dues-written'
import { monthNamed } from '@fairgarden/members/lib/hours-written'
import { DuesStands, DuesStateName } from '@fairgarden/members/lib/ui/DuesState'
import { Note } from '@fairgarden/members/lib/ui/Page'
import { LocaleDues } from '../_locales'
import styles from './dues.module.css'

/** A way to pay, said from the documents' schedule in the page's own language: “Each month from April to October”. */
export function WayName({ way: { isWhole, months }, locale }: { way: Way; locale: string }) {
  if (isWhole) return months.length === 0 ? <LocaleDues.WayYearly /> : <LocaleDues.WayYearlyIn months={monthsNamed(locale, months, 'disjunction')} />
  if (months.length === 12) return <LocaleDues.WayMonthly />
  const span = spanOf(months)
  return span ? <LocaleDues.WaySeason from={monthNamed(locale, span.from)} to={monthNamed(locale, span.to)} /> : <LocaleDues.WayMonths months={monthsNamed(locale, months)} />
}

/** What it comes to for somebody who joined on a day: all of it, or each part, where that can be told; or that they joined after the last. */
export function WayComesTo({ way, year, joinedAt, locale }: { way: KeptWay; year: number; joinedAt: Date; locale: string }) {
  if (way.isWhole) {
    // What a newcomer pays, the documents say in words.
    const amount = way.amount ?? (joinedAt.getUTCFullYear() === year ? null : way.yearly)
    return amount === null ? null : <bdi>{moneyIn(locale, { thousandths: amount, currency: way.currency })}</bdi>
  }
  const parts = partsOf(way, year, joinedAt)
  if (parts.length === 0) return <LocaleDues.NoPartLeft />
  const amounts = amountsOf(way, parts)
  const [first, last] = [amounts[0], amounts.at(-1)]
  if (!first || !last) return null
  return first.thousandths === last.thousandths ? <LocaleDues.EachPart amount={moneyIn(locale, first)} /> : <LocaleDues.EachPartLast amount={moneyIn(locale, first)} last={moneyIn(locale, last)} />
}

/** Where nothing is due yet, or nothing more for now: until when. A member can't be behind before that, whatever is recorded. */
export const NothingDue = ({ month, locale }: { month: number | undefined; locale: string }) =>
  month === undefined ? null : (
    <Note>
      <LocaleDues.NothingDueBefore month={monthNamed(locale, month)} />
    </Note>
  )

/** How somebody stands who pays in parts: each of the year's, what it comes to, and how it stands. What is over and not settled is said kindly, and only here: to them, and to whoever keeps the record. */
export function Parts({ stand, locale, isTheirs = false }: { stand: Stand; locale: string; /** Whoever is looking is on the page of their own dues. */ isTheirs?: boolean }) {
  const { state, parts, done, left, isNoneLeft } = stand
  if (isNoneLeft)
    return (
      <p>
        <LocaleDues.NoPartLeft />
      </p>
    )
  if (parts.length === 0) return null
  return (
    <>
      <p>
        <DuesStands state={state} done={done} all={parts.length} />
      </p>
      <ul className={styles.parts}>
        {parts.map(({ month, state: so, amount }) => (
          <li key={month}>
            <span className={styles.month}>{monthNamed(locale, month)}</span>
            {parts.some((one) => one.amount) ? <bdi className={styles.amount}>{amount && moneyIn(locale, amount)}</bdi> : null}
            {/* Of a month that is still to come there is nothing to say. */}
            {so !== 'none' || left.includes(month) ? (
              <span>
                <DuesStateName state={so} />
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {left.length > 0 ? <Note>{isTheirs ? <LocaleDues.PartsLeft months={monthsNamed(locale, left)} /> : <LocaleDues.MonthsLeft months={monthsNamed(locale, left)} />}</Note> : null}
    </>
  )
}

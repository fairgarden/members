import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { yearIn } from '@fairgarden/members/lib/hours-written'
import { Link } from '@fairgarden/members/lib/link'
import { Section } from '@fairgarden/members/lib/ui/Page'
import { LocaleHours } from '../_locales'
import styles from './hours.module.css'

/** The other years there is something in, the next one too where somebody is in it already, and this one: each has an address of its own. */
export function Years({ years, shown, thisYear, under, locale }: { years: readonly number[]; shown: number; thisYear: number; /** The page of this year. */ under: string; locale: string }) {
  const others = [...new Set([thisYear, ...years])].sort((one, other) => other - one).filter((year) => year !== shown)
  if (others.length === 0) return null
  return (
    <div className={styles.notOnPaper}>
      <Section title={<LocaleHours.OtherYears />}>
        <ul className={styles.years}>
          {others.map((year) => (
            <li key={year}>
              <TextLink render={<Link href={year === thisYear ? under : `${under}/${year}`} prefetch={false} />}>{year === thisYear ? <Locale.ThisYear /> : yearIn(locale, year)}</TextLink>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  )
}

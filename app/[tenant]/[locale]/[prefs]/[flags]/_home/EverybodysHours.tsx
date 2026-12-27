import { lengthIn } from '@fairgarden/members/lib/hours-written'
import { ENOUGH, ROUNDED, type Together } from '@fairgarden/members/lib/home'
import { Note, Section } from '@fairgarden/members/lib/ui/Page'
import { Locale } from '../_locales'
import { EverybodysMonths } from './HoursChart'
import styles from './home.module.css'

/** A line of fewer points than this shows nothing that goes up or down. */
const FEW = 3
export const isDrawn = (months: readonly Together[]): boolean => months.filter(({ minutes }) => minutes !== null).length >= FEW

/** The first of the charts: about how long everybody took together in each of the last twelve months that are over, with nobody named, and what is left out of it. */
export const EverybodysHours = ({ months, locale }: { months: readonly Together[]; locale: string }) => (
  <Section title={<Locale.EverybodysHours />}>
    <div className={`${styles.figure} ${styles.everybodys}`}>
      <EverybodysMonths months={months} />
    </div>
    <Note>
      <Locale.EverybodysNote step={lengthIn(locale, ROUNDED)} few={ENOUGH} />
    </Note>
  </Section>
)

/** While there is nothing to draw, which in a small organization can be for good: that there will be, under the hours that somebody does have. */
export const NothingDrawnYet = () => (
  <Note>
    <Locale.TooFewMonths few={ENOUGH} />
  </Note>
)

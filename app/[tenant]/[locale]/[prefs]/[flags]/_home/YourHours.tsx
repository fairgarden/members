import { Button } from '@fairgarden/design/actions/button'
import { SpecList, SpecListItem } from '@fairgarden/design/data/spec-list'
import { lengthIn, LOG_ID, monthNamed, sumOf, together, type Minutes } from '@fairgarden/members/lib/hours-written'
import { Link } from '@fairgarden/members/lib/link'
import type { Member } from '@fairgarden/members/lib/members'
import { shareFor } from '@fairgarden/members/lib/policy'
import type { Site } from '@fairgarden/members/lib/site'
import { inStanding } from '@fairgarden/members/lib/standing'
import { Note, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { Locale } from '../_locales'
import { ShareMeter } from '../hours/_ui/ShareMeter'
import { YourMonths } from './HoursChart'
import styles from './home.module.css'

/** A picture of one or two numbers says less than the numbers. */
const FEW = 2

/** How far along they are with what the documents ask of them this year, in the documents' words. Of somebody who has logged none there is only what is asked: a row of empty bars tells them nothing. */
async function Asked({ share, isAny, locale }: { share: NonNullable<Awaited<ReturnType<typeof shareFor>>>; isAny: boolean; locale: string }) {
  const asked = share.flatMap(({ words, state, hours }) => (state !== 'unkept' && hours?.needed && (isAny || words !== null) ? [{ words, done: hours.minutes, needed: hours.needed }] : []))
  if (asked.length === 0) return null
  const said = await Promise.all(asked.map(async ({ done, needed }) => ({ shown: await Locale.SoFar.text({ done: lengthIn(locale, done, 'narrow'), needed: lengthIn(locale, needed, 'narrow') }), read: await Locale.SoFar.text({ done: lengthIn(locale, done), needed: lengthIn(locale, needed) }) })))
  return (
    <ul className={styles.shares}>
      {asked.map(({ words, done, needed }, index) => (
        <li key={index}>
          {/* As the organization's documents say it. */}
          <p id={`share-${index}`} {...(words === null ? {} : { dir: 'auto' })}>
            {words ?? <Locale.VolunteerHours />}
          </p>
          {isAny ? <ShareMeter minutes={done} needed={needed} {...said[index]} labelledBy={`share-${index}`} /> : null}
        </li>
      ))}
    </ul>
  )
}

/** A member's own hours this year: how long, a bar for each month, and what is asked of them. In January the year is the month, and said once. */
export async function YourHours({ site, member, months, month, locale }: { site: Site; member: Member; /** This year's, from January on. */ months: readonly Minutes[]; /** Which month it is, January as 1. */ month: number; locale: string }) {
  const share = inStanding(member) ? await shareFor(site, member, 'year', sumOf(months)) : []
  const yours = months.map(together)
  const sum = yours.reduce((all, minutes) => all + minutes, 0)
  // East of here it can be the next one already.
  const upTo = Math.max(month, yours.findLastIndex((minutes) => minutes > 0) + 1)
  return (
    <Section title={<Locale.YourHours />}>
      {sum > 0 ? (
        <p>
          <Locale.HoursThisYear length={lengthIn(locale, sum)} />
        </p>
      ) : (
        <Stack tight>
          <p>
            <Locale.NoHoursYet />
          </p>
          {inStanding(member) ? (
            <div className={`${styles.row} ${styles.notOnPaper}`}>
              <Button render={<Link href={`/hours#${LOG_ID}`} />} nativeButton={false}>
                <Locale.GoLogHours />
              </Button>
            </div>
          ) : null}
        </Stack>
      )}
      {sum === 0 || upTo < 2 ? null : upTo > FEW ? (
        <div className={styles.figure}>
          <YourMonths months={yours.slice(0, upTo)} />
        </div>
      ) : (
        <SpecList>
          {yours.slice(0, upTo).map((minutes, at) => (
            <SpecListItem key={at} label={monthNamed(locale, at + 1)}>
              {lengthIn(locale, minutes)}
            </SpecListItem>
          ))}
        </SpecList>
      )}
      {share ? (
        <Asked share={share} isAny={sum > 0} locale={locale} />
      ) : (
        <Note>
          <Locale.Unchecked />
        </Note>
      )}
    </Section>
  )
}

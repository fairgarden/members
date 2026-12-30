import { Link as TextLink } from '@fairgarden/design/actions/link'
import { SpecList, SpecListItem } from '@fairgarden/design/data/spec-list'
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from '@fairgarden/design/data/table'
import type { Owed } from '@fairgarden/members/lib/dues'
import type { countMembers, latestOf } from '@fairgarden/members/lib/home'
import { dayShort, lengthIn, yearNow } from '@fairgarden/members/lib/hours-written'
import { Link } from '@fairgarden/members/lib/link'
import { DuesStateName } from '@fairgarden/members/lib/ui/DuesState'
import { Section } from '@fairgarden/members/lib/ui/Page'
import { formattingLocale } from '@fairgarden/localization/locale'
import { Locale } from '../_locales'
import styles from './home.module.css'

/** The last of a member's own hours, and the way to all of them. */
export const LatestHours = ({ latest, locale }: { latest: Awaited<ReturnType<typeof latestOf>>; locale: string }) =>
  latest.length === 0 ? null : (
    <Section title={<Locale.YourLatestHours />}>
      <Table strategy="fit" density="compact">
        <TableHead>
          <TableRow>
            <TableHeaderCell>
              <Locale.ColumnDay />
            </TableHeaderCell>
            <TableHeaderCell>
              <Locale.ColumnWhat />
            </TableHeaderCell>
            <TableHeaderCell numeric className={styles.length}>
              <Locale.ColumnHowLong />
            </TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {latest.map(({ day, what, minutes }, index) => (
            <TableRow key={index}>
              <TableCell>
                <time dateTime={day} className={styles.day}>
                  {dayShort(locale, day, yearNow())}
                </time>
              </TableCell>
              <TableCell>
                <bdi className={styles.words}>{what}</bdi>
              </TableCell>
              <TableCell numeric>{lengthIn(locale, minutes, 'narrow')}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className={styles.notOnPaper}>
        <TextLink render={<Link href="/hours" />}>
          <Locale.SeeAllYourHours />
        </TextLink>
      </p>
    </Section>
  )

/** How dues can stand, as it is counted. */
const STATES = ['paid', 'so-far', 'part', 'settled', 'arranged', 'waived', 'none'] as const satisfies Owed['stand']['state'][]

/** For whoever keeps the record: how many members' dues stand how this year, and the way to whose. Not on paper: of a few, one that is by itself would be somebody. */
export function EverybodysDues({ people, locale }: { people: readonly Owed[]; locale: string }) {
  const number = new Intl.NumberFormat(formattingLocale(locale))
  const counted = STATES.flatMap((state) => {
    const many = people.filter(({ stand }) => stand.state === state).length
    return many > 0 ? [{ state, many }] : []
  })
  return (
    <div className={styles.notOnPaper}>
      <Section title={<Locale.DuesThisYear />}>
        <Table strategy="fit" density="compact">
          <TableHead>
            <TableRow>
              <TableHeaderCell>
                <Locale.Dues />
              </TableHeaderCell>
              <TableHeaderCell numeric>
                <Locale.TheMembers />
              </TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {counted.map(({ state, many }) => (
              <TableRow key={state}>
                <TableHeaderCell scope="row">
                  <DuesStateName state={state} />
                </TableHeaderCell>
                <TableCell numeric>{number.format(many)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p>
          <TextLink render={<Link href="/dues/everyone" />}>
            <Locale.SeeEveryonesDues />
          </TextLink>
        </p>
      </Section>
    </div>
  )
}

/** For whoever may see the list: how many members there are, how many of them came this year, and the way to who they are. */
export function HowManyMembers({ all, came, locale }: Awaited<ReturnType<typeof countMembers>> & { locale: string }) {
  const number = new Intl.NumberFormat(formattingLocale(locale))
  return (
    <Section title={<Locale.TheMembers />}>
      <SpecList>
        <SpecListItem label={<Locale.MembersNow />}>{number.format(all)}</SpecListItem>
        <SpecListItem label={<Locale.JoinedThisYear />}>{number.format(came)}</SpecListItem>
      </SpecList>
      <p className={styles.notOnPaper}>
        <TextLink render={<Link href="/list" />}>
          <Locale.SeeMemberList />
        </TextLink>
      </p>
    </Section>
  )
}

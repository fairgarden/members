import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { dayIn, dayNow, isolated } from '@fairgarden/members/lib/hours-written'
import { idHref } from '@fairgarden/members/lib/href'
import type { Member } from '@fairgarden/members/lib/members'
import { arePositionsKeptThere } from '@fairgarden/members/lib/positions'
import type { Site } from '@fairgarden/members/lib/site'
import { Note, Section } from '@fairgarden/members/lib/ui/Page'
import { Tellings, Told } from '@fairgarden/members/lib/ui/Told'

/**
 * The positions somebody holds, to read: since when, until when, and the
 * meeting that decided it. Whoever holds one past the day their term ended
 * goes on until somebody follows them. None is changed here. `confirms` is whether
 * whoever is looking may let people in, who is told where they are.
 */
export async function Positions({ site, member, locale, confirms }: { site: Site; member: Pick<Member, 'positions'>; locale: string; confirms: boolean }) {
  const { positions } = member
  const isThere = await arePositionsKeptThere(site.tenant)
  if (positions.length === 0 && !(confirms && isThere)) return null
  const today = dayNow()
  return (
    <Section title={<Locale.Positions />}>
      {positions.length > 0 ? (
        <Tellings>
          {positions.map(({ id, title, from, until, meeting }) => (
            <Told key={id} isSmall label={<bdi>{title}</bdi>}>
              {[
                from ? <Locale.PositionSince key="from" day={dayIn(locale, from)} /> : null,
                until === null ? null : until < today ? <Locale.PositionOver key="until" day={dayIn(locale, until)} /> : <Locale.PositionUntil key="until" day={dayIn(locale, until)} />,
                meeting ? (
                  <TextLink key="meeting" href={meeting.url}>
                    <Locale.DecidedAt meeting={isolated(meeting.name)} />
                  </TextLink>
                ) : null,
              ]
                .filter((said) => said !== null)
                .flatMap((said, index) => (index > 0 ? [' · ', said] : [said]))}
            </Told>
          ))}
        </Tellings>
      ) : (
        <p>
          <Locale.NoPositions />
        </p>
      )}
      {confirms && isThere ? (
        <Note>
          <Locale.PositionsNote />{' '}
          <TextLink href={idHref(site.issuer, '/positions', locale)}>
            <Locale.SeePositions />
          </TextLink>
        </Note>
      ) : null}
    </Section>
  )
}

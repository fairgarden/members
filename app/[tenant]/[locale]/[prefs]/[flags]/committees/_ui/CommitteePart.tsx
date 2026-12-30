import type { ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { Asking, CommitteeListed, Seen } from '@fairgarden/members/lib/committee-list'
import { clockIn, clocksIn, dayIn, isolated } from '@fairgarden/members/lib/hours-written'
import type { Place } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import type { MeetingDay } from '@fairgarden/members/lib/meeting-days'
import { Note, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { placeOf } from '@fairgarden/members/lib/ui/places'
import { Tellings, Told } from '@fairgarden/members/lib/ui/Told'
import { Words } from '@fairgarden/members/lib/ui/Words'
import { pageOf } from '@fairgarden/members/lib/username'
import { LocaleCommittees } from '../_locales'
import { committee as act, type CommitteeStep } from '../actions'
import styles from './committees.module.css'
import { Stays } from './Stays'

/** What the documents say, a line for each, in their own words and going the way those go, bullets and all. */
export const Reasons = ({ children }: { children: readonly string[] }) => (
  <ul dir="auto" className={styles.reasons}>
    {children.map((reason) => (
      <li key={reason}>{reason}</li>
    ))}
  </ul>
)

const named = ({ name }: Seen): ReactNode => (name === null ? <Locale.NoName /> : <bdi>{name}</bdi>)

/** Whoever is looking, among the others: by their name, with a word that it is theirs. */
const You = async ({ name }: Seen) => <LocaleCommittees.NameYou name={isolated(name ?? (await Locale.NoName.text()))} />

/** Some people by their names, each leading to their page. */
const People = ({ people, nobody }: { people: readonly Seen[]; nobody: ReactNode }) =>
  people.length === 0 ? (
    nobody
  ) : (
    <ul className={styles.people}>
      {people.map((one) => (
        <li key={one.id}>
          <TextLink render={<Link href={pageOf(one)} prefetch={false} />}>{one.isYou ? <You {...one} /> : named(one)}</TextLink>
        </li>
      ))}
    </ul>
  )

/** The day a committee meets by itself, and at what time where that is known. */
const Meets = ({ often, week, day, starts, ends, locale }: MeetingDay & { locale: string }) => (
  <LocaleCommittees.Meets often={often} week={week ?? 'none'} day={day} time={starts ? isolated(ends ? clocksIn(locale, starts, ends) : clockIn(locale, starts)) : 'none'} />
)

/** One committee: what it does, how whoever is looking is on it or can be, and who else is. */
export function CommitteePart({
  id,
  name,
  does,
  joining,
  meets,
  isHeaded,
  isOffice,
  heads,
  others,
  yours,
  ask,
  asks,
  mayJoin,
  whose,
  place,
  meetings,
}: CommitteeListed & {
  /** The documents let whoever is looking be on a committee. */
  mayJoin: boolean
  /** The `id` of whoever is looking. */
  whose: string
  place: Place
  /** Where the meetings are kept, if somewhere. */
  meetings: string | undefined
}) {
  const at = placeOf(id)
  /** One press, by a name that says which committee it is about. */
  const press = (is: CommitteeStep, words: ReactNode, { other, isPlain = false, after }: { other?: Asking; isPlain?: boolean; /** The `id`s of what is to be known before. */ after?: string } = {}) => {
    const button = [is, at, other?.id].filter(Boolean).join('-')
    return (
      <form action={act.bind(null, place, { is, whose, committee: id, other: other?.id })}>
        <Button type="submit" size="sm" variant={isPlain ? 'text' : undefined} id={button} aria-describedby={after} aria-labelledby={`${button} ${other ? `asks-${at}-${other.id}` : `${at}-title`}`}>
          {words}
        </Button>
      </form>
    )
  }
  const ends = meetings ? <LocaleCommittees.EndsAtMeeting /> : <LocaleCommittees.EndsByKeeper />
  const { since } = yours ?? {}
  const says = `${at}-says`
  const [when, how] = [`${at}-when`, `${at}-how`]
  const before = meets ? `${when} ${how}` : how

  const joins: ReactNode = isOffice ? (
      <LocaleCommittees.ByOffice />
    ) : joining === 'open' ? (
      <LocaleCommittees.ByYourself />
    ) : joining === 'head' ? (
      isHeaded ? <LocaleCommittees.ByHead /> : <LocaleCommittees.ByList />
    ) : joining === 'vote' ? (
      <LocaleCommittees.ByVote />
    ) : isHeaded ? (
      <LocaleCommittees.ByAsking />
    ) : (
      <LocaleCommittees.ByAskingOfficer />
    )
  return (
    <Stays id={at} title={<bdi>{name}</bdi>} state={`${yours ? 'on' : (ask ?? 'off')} ${asks.length}`} says={yours || ask ? says : undefined}>
      {does ? <Words>{does}</Words> : null}
      {yours ? (
        <p id={says}>
          {yours.heads ? <LocaleCommittees.YouHead /> : yours.isByPosition ? <LocaleCommittees.YouHold /> : since?.day ? <LocaleCommittees.YoursSince day={dayIn(place.locale ?? 'en', since.day)} /> : <LocaleCommittees.Yours />}
          {yours.isByPosition ? <> {ends}</> : null}
          {since?.meeting ? (
            <>
              {' '}
              <TextLink href={since.meeting.url}>
                <Locale.DecidedAt meeting={isolated(since.meeting.name)} />
              </TextLink>
            </>
          ) : null}
        </p>
      ) : ask ? (
        <p id={says}>{ask === 'waiting' ? <LocaleCommittees.YouAsked /> : <LocaleCommittees.YouAskedNo />}</p>
      ) : null}
      {asks.length > 0 ? (
        <Section within title={<LocaleCommittees.WhoAsks />}>
          <Tellings>
            {asks.map((one) => (
              <Told
                key={one.id}
                isSmall
                label={
                  <TextLink id={`asks-${at}-${one.id}`} render={<Link href={pageOf(one)} prefetch={false} />}>
                    {named(one)}
                  </TextLink>
                }
              >
                <Stack tight>
                  {one.isAllowed && one.first.length === 0 ? null : (
                    <div>
                      {one.isAllowed ? <LocaleCommittees.MakeSure /> : <LocaleCommittees.CannotJoin />}
                      <Reasons>{one.isAllowed ? one.first : one.reasons}</Reasons>
                    </div>
                  )}
                  <Stack row>
                    {one.isAllowed ? press('let-in', <LocaleCommittees.LetIn />, { other: one }) : null}
                    {press('not-now', <Locale.NotNow />, { other: one, isPlain: true })}
                  </Stack>
                </Stack>
              </Told>
            ))}
          </Tellings>
        </Section>
      ) : null}
      <Tellings>
        {heads && others ? (
          <>
            <Told isSmall label={<LocaleCommittees.Head />}>
              <People people={heads} nobody={<LocaleCommittees.NobodyHeadsIt />} />
            </Told>
            <Told isSmall label={<LocaleCommittees.Members />}>
              <People people={others} nobody={<LocaleCommittees.NobodyOnIt />} />
            </Told>
          </>
        ) : null}
        {meets ? (
          <Told isSmall label={<LocaleCommittees.WhenItMeets />}>
            <span id={when}>
              <Meets {...meets} locale={place.locale ?? 'en'} />
            </span>
          </Told>
        ) : null}
        {yours ? null : (
          <Told isSmall label={<LocaleCommittees.HowToJoin />}>
            <span id={how}>
              {joins} {isOffice ? null : <LocaleCommittees.MeansMeetings />}
            </span>
          </Told>
        )}
      </Tellings>
      {yours && !yours.isByPosition ? (
        <Stack row>
          <Button size="sm" id={`leave-${at}`} aria-labelledby={`leave-${at} ${at}-title`} render={<Link href={`/committees/${encodeURIComponent(id)}/leave`} prefetch={false} />} nativeButton={false}>
            <LocaleCommittees.Leave />
          </Button>
        </Stack>
      ) : null}
      {!yours && ask === 'waiting' ? <Stack row>{press('take-back', <LocaleCommittees.TakeBack />)}</Stack> : null}
      {!yours && mayJoin && joining === 'open' ? <Stack row>{press('join', <LocaleCommittees.Join />, { after: before })}</Stack> : null}
      {!yours && mayJoin && joining === 'head' && ask !== 'waiting' ? <Stack row>{press('ask', ask === 'declined' ? <LocaleCommittees.AskAgain /> : <LocaleCommittees.AskToJoin />, { after: before })}</Stack> : null}
      {!yours && joining === 'vote' && meetings ? (
        <Stack row>
          <Button size="sm" id={`meetings-${at}`} aria-labelledby={`meetings-${at} ${at}-title`} render={<a href={meetings} />} nativeButton={false}>
            <LocaleCommittees.SeeMeetings />
          </Button>
        </Stack>
      ) : null}
    </Stays>
  )
}

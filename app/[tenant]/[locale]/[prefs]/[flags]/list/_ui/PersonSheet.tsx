import type { ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Tag } from '@fairgarden/design/feedback/tag'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { friend, type FriendStep } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/friends/actions'
import type { Friendship } from '@fairgarden/members/lib/friends'
import type { Place } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import type { Person } from '@fairgarden/members/lib/listing'
import type { Notice, Way } from '@fairgarden/members/lib/profile'
import { inStanding } from '@fairgarden/members/lib/standing'
import { CodeWay } from '@fairgarden/members/lib/ui/CodeWay'
import { MembershipFacts } from '@fairgarden/members/lib/ui/MembershipFacts'
import { Note, Section, Sheet, Stack } from '@fairgarden/members/lib/ui/Page'
import { Tellings, Told } from '@fairgarden/members/lib/ui/Told'
import { MembershipKept } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/status/_ui/MembershipKept'
import { PersonHeader } from './PersonHeader'
import styles from './person.module.css'

const NOTICES: Record<Notice, ReactNode> = {
  weeks: <Locale.TheirNoticeWeeks />,
  week: <Locale.TheirNoticeWeek />,
  day: <Locale.TheirNoticeDay />,
}

const WAYS: Record<Way, ReactNode> = {
  computer: <Locale.TheirWayComputer />,
  phone: <Locale.TheirWayPhone />,
  paper: <Locale.TheirWayPaper />,
  talking: <Locale.TheirWayTalking />,
}

/** What two members do about being friends, from the page of one of them: whoever is looking is `whose`. */
function Befriending({ person, friendship, whose, place }: { person: Person; friendship: Friendship; whose: string; place: Place }) {
  const step = (is: FriendStep, words: ReactNode) => (
    <form action={friend.bind(null, place, { step: is, whose, other: person.id, from: 'page' })}>
      <Button type="submit" variant={is === 'add' ? undefined : 'text'}>
        {words}
      </Button>
    </form>
  )
  return (
    <Stack tight>
      {friendship === 'none' ? null : (
        <Note>
          {friendship === 'friends' ? <Locale.YouAreFriends /> : person.name === null ? friendship === 'asks' && <Locale.FriendAsks /> : friendship === 'asks' ? <Locale.AsksYou name={person.name} /> : <Locale.YouAsked name={person.name} />}
        </Note>
      )}
      <Stack row>
        <Button render={<Link href={`/hours/with/${person.id}`} prefetch={false} />} nativeButton={false}>
          <Locale.LogTogether />
        </Button>
        {friendship === 'none' || friendship === 'asks' ? step('add', <Locale.AddFriend />) : null}
        {friendship === 'asks' ? step('decline', <Locale.NotNow />) : null}
        {friendship === 'friends' ? step('end', <Locale.EndFriendship />) : null}
      </Stack>
    </Stack>
  )
}

/** What a member can do from their own page, beside their code at the top: what scanning their own name tag is for. */
const OwnWays = ({ isOnlyName }: { isOnlyName: boolean }) => (
  <Stack row>
    <Button render={<Link href="/hours" />} nativeButton={false}>
      <Locale.GoLogHours />
    </Button>
    <Button render={<Link href="/profile" />} nativeButton={false}>
      {isOnlyName ? <Locale.AddToProfile /> : <Locale.ChangeProfile />}
    </Button>
  </Stack>
)

/**
 * One member, as they chose to be seen by the others: by their name, and what
 * else they told or show. What they left out is not there at all. The same at
 * the address on their name tag as from the list.
 */
export function PersonSheet({ person, isInList, friendship, whose, place }: { person: Person; isInList: boolean; friendship: Friendship; /** The `id` of whoever is looking. */ whose: string; place: Place }) {
  const { bio, skills, notice, ways, email, phone, roles, joinedAt, isYou, membership } = person
  const isTold = Boolean(bio || skills.length > 0 || notice || ways.length > 0 || email || phone)
  const isOnlyName = !isTold && roles.length === 0 && !joinedAt
  return (
    <Sheet>
      <PersonHeader person={person} isInList={isInList} beside={isYou && person.username !== null && person.name !== null ? <CodeWay /> : undefined} />
      {isYou ? <OwnWays isOnlyName={isOnlyName} /> : isInList && (!membership || inStanding(membership)) ? <Befriending person={person} friendship={friendship} whose={whose} place={place} /> : null}
      {isYou || isOnlyName ? <Note>{!isYou ? <Locale.NothingYet /> : isOnlyName ? <Locale.YoursOnlyName /> : <Locale.Yours />}</Note> : null}
      {isTold ? (
        <div className={styles.told}>
          <Tellings>
            {bio ? (
              <Told label={<Locale.About />}>
                <p dir="auto" className={styles.said}>
                  {bio}
                </p>
              </Told>
            ) : null}
            {skills.length > 0 ? (
              <Told label={<Locale.CanHelpWith />}>
                <ul className={styles.several}>
                  {skills.map((skill) => (
                    <li key={skill}>
                      <Tag dir="auto">{skill}</Tag>
                    </li>
                  ))}
                </ul>
              </Told>
            ) : null}
            {notice ? <Told label={<Locale.NoticeNeeded />}>{NOTICES[notice]}</Told> : null}
            {ways.length > 0 ? (
              <Told label={<Locale.TakesPart />}>
                <ul className={styles.several}>
                  {ways.map((way) => (
                    <li key={way}>{WAYS[way]}</li>
                  ))}
                </ul>
              </Told>
            ) : null}
            {email ? (
              <Told label={<Locale.EmailAddress />}>
                <TextLink href={`mailto:${email}`}>{email}</TextLink>
              </Told>
            ) : null}
            {phone ? (
              <Told label={<Locale.PhoneNumber />}>
                {/* As it is written, and dialed without what is only to read it by. The same way round in any language. */}
                <TextLink href={`tel:${phone.replace(/[^\d+*#,;]/g, '')}`}>
                  <bdi dir="ltr">{phone}</bdi>
                </TextLink>
              </Told>
            ) : null}
          </Tellings>
        </div>
      ) : null}
      {membership ? (
        <Section title={<Locale.OnlyConfirmers />}>
          <Note>{inStanding(membership) ? <Locale.OnlyConfirmersNote /> : <Locale.TheirsOnHold />}</Note>
          <MembershipFacts {...membership} isTheirs />
          <MembershipKept id={person.id} isYou={isYou} place={place} />
        </Section>
      ) : null}
    </Sheet>
  )
}

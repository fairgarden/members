import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache, type ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Tag } from '@fairgarden/design/feedback/tag'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { isConfirmer } from '@fairgarden/members/lib/confirmer'
import { Link } from '@fairgarden/members/lib/link'
import { listAccess } from '@fairgarden/members/lib/list-access'
import { personFor, type Person } from '@fairgarden/members/lib/listing'
import { memberInStanding, type PageProps } from '@fairgarden/members/lib/member-page'
import type { Notice, Way } from '@fairgarden/members/lib/profile'
import { inStanding } from '@fairgarden/members/lib/standing'
import { MembershipFacts } from '@fairgarden/members/lib/ui/MembershipFacts'
import { Note, Section, Sheet } from '@fairgarden/members/lib/ui/Page'
import { Tellings, Told } from '@fairgarden/members/lib/ui/Told'
import { viewerOf } from '@fairgarden/members/lib/viewer'
import { LocaleList } from '../_locales'
import { Closed } from '../_ui/Closed'
import { PersonHeader } from '../_ui/PersonHeader'
import styles from '../_ui/person.module.css'

type Params = PageProps['params'] & Promise<{ id: string }>

/** Whoever has this page, as far as whoever is looking may see them: worked out once for the page and its title. */
const personAt = cache(async (tenant: string, id: string): Promise<Person | undefined> => {
  const { site, member } = await viewerOf(tenant)
  if (!member || !inStanding(member)) return undefined
  const [confirms, { isOpen }] = await Promise.all([isConfirmer(tenant), listAccess(tenant)])
  return personFor(site.tenant, { sub: member.sub, confirms, seesList: isOpen }, id)
})

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tenant, id } = await params
  const person = await personAt(tenant, id)
  return { title: person ? (person.name ?? (await Locale.NoName.text())) : await Locale.MemberList.text() }
}

const NOTICES: Record<Notice, ReactNode> = {
  weeks: <LocaleList.NoticeWeeks />,
  week: <LocaleList.NoticeWeek />,
  day: <LocaleList.NoticeDay />,
}

const WAYS: Record<Way, ReactNode> = {
  computer: <LocaleList.WayComputer />,
  phone: <LocaleList.WayPhone />,
  paper: <LocaleList.WayPaper />,
  talking: <LocaleList.WayTalking />,
}

/** One member, as they chose to be seen by the others: by their name, and what else they told or show. What they left out is not there at all. */
export default async function PersonPage({ params }: { params: Params }) {
  const { id } = await params
  const { place } = await memberInStanding(params, `/list/${id}`)
  const [person, { isOpen, reasons }] = await Promise.all([personAt(place.tenant, id), listAccess(place.tenant)])
  // Their own page is theirs to see, whoever else may. Of any other it is not even said whether there is one.
  if (!isOpen && !person) return <Closed reasons={reasons} />
  if (!person) notFound()
  const { bio, skills, notice, ways, email, phone, roles, joinedAt, isYou, membership } = person
  const isTold = Boolean(bio || skills.length > 0 || notice || ways.length > 0 || email || phone)
  const isOnlyName = !isTold && roles.length === 0 && !joinedAt
  return (
    <Sheet>
      <PersonHeader
        person={person}
        isInList={isOpen}
        actions={
          isYou ? (
            <Button render={<Link href="/profile" />} nativeButton={false}>
              {isOnlyName ? <LocaleList.AddToProfile /> : <LocaleList.ChangeProfile />}
            </Button>
          ) : undefined
        }
      />
      {isYou || isOnlyName ? <Note>{!isYou ? <LocaleList.NothingYet /> : isOnlyName ? <LocaleList.YoursOnlyName /> : <LocaleList.Yours />}</Note> : null}
      {isTold ? (
        <div className={styles.told}>
          <Tellings>
            {bio ? (
              <Told label={<LocaleList.About />}>
                <p dir="auto" className={styles.said}>
                  {bio}
                </p>
              </Told>
            ) : null}
            {skills.length > 0 ? (
              <Told label={<LocaleList.CanHelpWith />}>
                <ul className={styles.several}>
                  {skills.map((skill) => (
                    <li key={skill}>
                      <Tag dir="auto">{skill}</Tag>
                    </li>
                  ))}
                </ul>
              </Told>
            ) : null}
            {notice ? <Told label={<LocaleList.NoticeNeeded />}>{NOTICES[notice]}</Told> : null}
            {ways.length > 0 ? (
              <Told label={<LocaleList.TakesPart />}>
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
        <Section title={<LocaleList.OnlyConfirmers />}>
          <Note>{inStanding(membership) ? <LocaleList.OnlyConfirmersNote /> : <LocaleList.TheirsOnHold />}</Note>
          <MembershipFacts {...membership} isTheirs />
        </Section>
      ) : null}
    </Sheet>
  )
}

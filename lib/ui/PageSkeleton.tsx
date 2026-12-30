'use client'

import type { ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Skeleton, SkeletonGroup } from '@fairgarden/design/feedback/skeleton'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { AvailabilityWords } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/availability/_ui/AvailabilityWords'
import { ListNote, MemberList } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/list/_ui/MemberList'
import { PersonHeader } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/list/_ui/PersonHeader'
import { DidYouMeetWaiting, NotConfirmedYetWaiting } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/tag/_ui/Meetings'
import { ProfileFormWaiting } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/ProfileForm'
import { useLocale } from '@fairgarden/members/lib/link'
import type { Member } from '@fairgarden/members/lib/members'
import { inStanding } from '@fairgarden/members/lib/standing'
import { isPersons } from '@fairgarden/members/lib/username'
import type { Waiting } from '@fairgarden/members/lib/waits'
import { isBegunBy } from './begun'
import { CodeWay } from './CodeWay'
import { AllEvents, AllReminders, Events, EventsPages, eventsWaiting } from './Events'
import { FromAccount } from './FromAccount'
import { HomeSheet } from './HomeSheet'
import { HoursLede } from './HoursLede'
import { HoursTotalsWaiting } from './HoursTotals'
import { HoursWays } from './HoursWays'
import { MembershipFacts } from './MembershipFacts'
import { Note, Page, Section, Sheet, Stack } from './Page'
import { Reminders } from './Reminders'
import { StatusBar } from './StatusBar'
import { WaitsForYou } from './WaitsForYou'

/** What the frame knows of a member from the start, so a page that says it need not wait to. */
export interface KnownMember extends Pick<Member, 'status' | 'joinedAt' | 'roles'> {
  /** What their own profile goes by. */
  id: string
  name: string | null
  /** The name the others see. */
  goesBy: string | null
  /** They may let people in. */
  confirms: boolean
  /** They may see the list of members. */
  seesList: boolean
  /** There are committees, and they may look at them. */
  hasCommittees: boolean
  /** They have an address, and so a code on their name tag, to hold up. */
  hasTag: boolean
  /** They show the others what they volunteer for. */
  showsWork: boolean
  /** The documents speak of dues. */
  owes: boolean
  /** They keep the record of dues. */
  keepsDues: boolean
  waits: Waiting
  /** How many things happened of late that their first page tells of. */
  happened: number
}

const Loading = ({ children }: { children: ReactNode }) => (
  <SkeletonGroup label={<Locale.Loading />}>{children}</SkeletonGroup>
)

/** What covers a button whose words are known, at its size. */
const covered = (words: ReactNode) => (
  <Skeleton shape="round">
    <Button>{words}</Button>
  </Skeleton>
)

/** They are known from the start: only what puts one away is still to come. */
const RemindersWaiting = ({ reminders }: Pick<Waiting, 'reminders'>) => <Reminders reminders={reminders} locale={useLocale()} away={(id, button) => <Skeleton shape="round">{button}</Skeleton>} />

/**
 * Each of a member's pages as it will be, while the server makes it: what is
 * the same for everyone, and a Skeleton for what is theirs. A page changed is
 * changed here too: `e2e/members.spec.ts` measures one against the other.
 */
const SKELETONS: Record<string, (member: KnownMember) => ReactNode> = {
  // Down to what waits for them, and as much room for what happened as it takes: what there is to look at under it, or beside it, and whose hours are the first of that, is not known before.
  '/': ({ name, status, joinedAt, waits, happened }) => (
    <HomeSheet bar={<StatusBar name={name} status={status} joinedAt={joinedAt} />} events={inStanding({ status }) ? <Loading><Events waits={waits} activity={eventsWaiting(happened)} /></Loading> : undefined}>
      <Loading>
        <Section title={inStanding({ status }) ? <Skeleton width="18ch" /> : <Locale.YourHours />}>
          <Skeleton shape="box" height={320} />
        </Section>
      </Loading>
    </HomeSheet>
  ),
  '/events': ({ waits, happened }) => (
    <Page title={<Locale.Events />}>
      <EventsPages at="all" />
      <Section title={<Locale.Reminders />}>
        <AllReminders waits={waits} />
      </Section>
      <Section title={<Locale.Activity />}>
        <Loading>
          <AllEvents rows={eventsWaiting(happened)} nothing={<Locale.NoActivityYet />} />
        </Loading>
      </Section>
    </Page>
  ),
  '/events/reminders': ({ waits: { reminders, claimed, met, ...waits } }) => (
    <Page title={<Locale.Reminders />}>
      <EventsPages at="reminders" />
      <Loading>
        <WaitsForYou {...waits} reminders={<RemindersWaiting reminders={reminders} />} meetings={<DidYouMeetWaiting claimed={claimed} />} />
        <NotConfirmedYetWaiting met={met} />
      </Loading>
    </Page>
  ),
  '/events/activity': ({ happened }) => (
    <Page title={<Locale.Activity />}>
      <EventsPages at="activity" />
      <Loading>
        <AllEvents rows={eventsWaiting(happened)} nothing={<Locale.NoActivityYet />} />
      </Loading>
    </Page>
  ),
  // Everything but who is in it, however many they are.
  '/list': ({ confirms }) => (
    <Page title={<Locale.MemberList />}>
      <ListNote confirms={confirms} />
      <Loading>
        <MemberList waiting />
      </Loading>
    </Page>
  ),
  '/profile': ({ id, status, roles, joinedAt, goesBy, hasTag }) => (
    <Page title={<Locale.YourProfile />} beside={hasTag ? <CodeWay /> : undefined} lede={inStanding({ status }) ? <Locale.ProfileLede /> : <Locale.ProfileLedeOnHold />}>
      <Loading>
        <Stack row>
          {inStanding({ status }) ? covered(<Locale.SeeYourPage />) : null}
          {covered(<Locale.SayWhenFree />)}
        </Stack>
        <ProfileFormWaiting showable={{ roles, joinedAt }} isBegun={isBegunBy(id)} />
        <FromAccount goesBy={goesBy} />
      </Loading>
    </Page>
  ),
  // What they said is not known before, nor whether they said anything.
  '/availability': ({ status }) => (
    <Page title={<Locale.WhenFree />} lede={<Locale.WhenFreeLede />}>
      <AvailabilityWords isOnHold={!inStanding({ status })} />
      <Loading>
        {['28ch', '44ch', '36ch'].map((width) => (
          <Skeleton key={width} width={width} />
        ))}
      </Loading>
    </Page>
  ),
  // Down to the hours there are: what is asked of them, and of whom, is not known before.
  '/hours': ({ status, confirms, showsWork }) => (
    <Page title={<Locale.VolunteerHours />} lede={<HoursLede showsWork={showsWork} />}>
      <HoursWays logs={inStanding({ status })} confirms={confirms} />
      <Loading>
        <HoursTotalsWaiting />
        {['36ch', '44ch', '30ch'].map((width) => (
          <Skeleton key={width} width={width} />
        ))}
      </Loading>
    </Page>
  ),
  '/hours/everyone': () => (
    <Page title={<Locale.EveryonesHours />} lede={<Locale.EveryonesHoursLede />}>
      <Loading>
        {['18ch', '24ch', '14ch'].map((name) => (
          <Skeleton key={name} width={name} />
        ))}
      </Loading>
    </Page>
  ),
  '/dues': ({ keepsDues }) => (
    <Page title={<Locale.Dues />} lede={<Locale.DuesLede />}>
      <Loading>
        {keepsDues ? <Stack row>{covered(<Locale.SeeEveryonesDues />)}</Stack> : null}
        {['36ch', '44ch', '30ch'].map((width) => (
          <Skeleton key={width} width={width} />
        ))}
      </Loading>
    </Page>
  ),
  '/dues/everyone': () => (
    <Page title={<Locale.EveryonesDues />} lede={<Locale.EveryonesDuesLede />}>
      <Loading>
        <Stack row>
          {covered(<Locale.SeeTotals />)}
          {covered(<Locale.SendReminder />)}
        </Stack>
        {['18ch', '24ch', '14ch'].map((name) => (
          <Skeleton key={name} width={name} />
        ))}
      </Loading>
    </Page>
  ),
  '/status': ({ status, joinedAt, roles }) => (
    <Page title={<Locale.YourStatus />} lede={<Locale.YourStatusLede />}>
      <MembershipFacts status={status} joinedAt={joinedAt} roles={roles} />
      <Loading>
        {['36ch', '44ch', '30ch'].map((width) => (
          <Skeleton key={width} width={width} />
        ))}
      </Loading>
    </Page>
  ),
  '/friends': () => (
    <Page title={<Locale.Friends />} lede={<Locale.FriendsLede />}>
      <Loading>
        {['18ch', '24ch', '14ch'].map((name) => (
          <Skeleton key={name} width={name} />
        ))}
      </Loading>
    </Page>
  ),
  // What the first of them is, and who is on it: how many there are is not known before.
  '/committees': () => (
    <Page title={<Locale.Committees />} lede={<Locale.CommitteesLede />}>
      <Loading>
        {['16ch', '20ch', '18ch'].map((name) => (
          <Section key={name} title={<Skeleton width={name} />}>
            <Skeleton width="44ch" />
            <Skeleton width="28ch" />
          </Section>
        ))}
      </Loading>
    </Page>
  ),
  '/tag': ({ hasTag }) => (
    <Page title={<Locale.NameTag />} lede={hasTag ? <Locale.NameTagLede /> : undefined}>
      <Loading>
        <Stack>
          <Skeleton shape="box" width="min(100%, 18rem)" height="18rem" />
          <Skeleton width="28ch" />
        </Stack>
      </Loading>
    </Page>
  ),
  '/referrals': () => (
    <Page title={<Locale.ReferSomeone />}>
      <Note>
        <Locale.ReferNote /> <Locale.ReadThePolicy />
      </Note>
      <Loading>
        <Stack row>{covered(<Locale.CreateReferral />)}</Stack>
      </Loading>
    </Page>
  ),
  // However many there are.
  '/applicants': () => (
    <Page title={<Locale.Applicants />} lede={<Skeleton width="44ch" />}>
      <Loading>
        {['18ch', '24ch', '14ch'].map((name) => (
          <Skeleton key={name} width={name} />
        ))}
      </Loading>
    </Page>
  ),
  '/advisors': () => (
    <Page title={<Locale.Advisors />} lede={<Locale.AdvisorsNote />}>
      <Loading>
        <Skeleton width="28ch" />
      </Loading>
    </Page>
  ),
  '/application-form': () => (
    <Page title={<Locale.ApplicationForm />}>
      <Loading>
        {['36ch', '44ch', '30ch'].map((question) => (
          <Skeleton key={question} width={question} />
        ))}
      </Loading>
    </Page>
  ),
  // Each organization's are its own, and as long as they are.
  '/policy': () => (
    <Page title={<Locale.Policy />} lede={<Locale.TermsLede />}>
      <Loading>
        {['22ch', '28ch', '18ch'].map((title) => (
          <Section key={title} title={<Skeleton width={title} />}>
            <Skeleton />
            <Skeleton width="72%" />
          </Section>
        ))}
      </Loading>
    </Page>
  ),
}

/** Whether there is something to stand in for the page at an address: nothing does for one with a query. */
export const hasSkeleton = (page: string) => isPersons(page) || Object.hasOwn(SKELETONS, page)

/** The page at one of the sidebar's addresses, or somebody's in the list, on its way. */
export const PageSkeleton = ({ page, member }: { page: string; member: KnownMember }) =>
  isPersons(page) ? (
    <Sheet>
      <Loading>
        <PersonHeader isInList={member.seesList} />
        <Skeleton width="34ch" />
      </Loading>
    </Sheet>
  ) : (
    SKELETONS[page]?.(member)
  )

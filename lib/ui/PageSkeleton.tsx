'use client'

import type { ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Skeleton, SkeletonGroup } from '@fairgarden/design/feedback/skeleton'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { ListNote, MemberList } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/list/_ui/MemberList'
import { PersonHeader } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/list/_ui/PersonHeader'
import { DidYouMeetWaiting, NotConfirmedYetWaiting } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/tag/_ui/Meetings'
import { ProfileFormWaiting } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/ProfileForm'
import { Link, useLocale } from '@fairgarden/members/lib/link'
import type { Shown } from '@fairgarden/members/lib/dues-ways'
import type { Reminder } from '@fairgarden/members/lib/reminder-written'
import type { Claimed, Met } from '@fairgarden/members/lib/meetings'
import type { Member } from '@fairgarden/members/lib/members'
import { inStanding } from '@fairgarden/members/lib/standing'
import { isPersons } from '@fairgarden/members/lib/username'
import { isBegunBy } from './begun'
import { DuesLine } from './DuesState'
import { FriendAsks } from './FriendAsks'
import { FromAccount } from './FromAccount'
import { HoursLine } from './HoursLine'
import { HoursTotalsWaiting } from './HoursTotals'
import { HoursWays } from './HoursWays'
import { MembershipFacts } from './MembershipFacts'
import { Note, Page, Section, Sheet, Stack } from './Page'
import { Reminders } from './Reminders'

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
  /** Somebody waits for them to say whether they worked together. */
  isAsked: boolean
  /** Who says that they met. */
  claimed: readonly Claimed[]
  /** Somebody asks to be friends. */
  isFriendAsking: boolean
  /** Whom they said they met before they joined, and who has not confirmed it. */
  met: readonly Met[]
  /** They have an address, and so a code on their name tag. */
  hasTag: boolean
  /** How this year's dues stand: null where the documents speak of none. */
  dues: Shown | null
  /** They keep the record of dues. */
  keepsDues: boolean
  /** What they are reminded of. */
  reminders: readonly Reminder[]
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
const RemindersWaiting = ({ reminders }: Pick<KnownMember, 'reminders'>) => <Reminders reminders={reminders} locale={useLocale()} away={(id, button) => <Skeleton shape="round">{button}</Skeleton>} />

/**
 * Each of a member's pages as it will be, while the server makes it: what is
 * the same for everyone, and a Skeleton for what is theirs. A page changed is
 * changed here too: `e2e/members.spec.ts` measures one against the other.
 */
const SKELETONS: Record<string, (member: KnownMember) => ReactNode> = {
  '/': ({ name, status, joinedAt, roles, isAsked, claimed, isFriendAsking, met, dues, reminders }) => (
    <Page title={<Locale.Membership />} lede={name}>
      <RemindersWaiting reminders={reminders} />
      <MembershipFacts status={status} joinedAt={joinedAt} roles={roles} />
      <Note>
        <Locale.MembershipNote />{' '}
        <TextLink render={<Link href="/status" />}>
          <Locale.SeeYourStatus />
        </TextLink>
      </Note>
      <Loading>
        <HoursLine sum={<Skeleton width="14ch" />} isAsked={isAsked} />
        {dues ? <DuesLine {...dues} /> : null}
        <DidYouMeetWaiting claimed={claimed} />
        {isFriendAsking ? <FriendAsks /> : null}
        <NotConfirmedYetWaiting met={met} />
      </Loading>
      <Section title={<Locale.YourAccount />}>
        <Note>
          <Locale.YourAccountNote />
        </Note>
        <Loading>
          <Stack row>{covered(<Locale.ManageAccount />)}</Stack>
        </Loading>
      </Section>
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
  '/profile': ({ id, status, roles, joinedAt, goesBy }) => (
    <Page title={<Locale.YourProfile />} lede={inStanding({ status }) ? <Locale.ProfileLede /> : <Locale.ProfileLedeOnHold />}>
      <Loading>
        {inStanding({ status }) ? <Stack row>{covered(<Locale.SeeYourPage />)}</Stack> : null}
        <ProfileFormWaiting showable={{ roles, joinedAt }} isBegun={isBegunBy(id)} />
        <FromAccount goesBy={goesBy} />
      </Loading>
    </Page>
  ),
  // Down to the hours there are: what is asked of them, and of whom, is not known before.
  '/hours': ({ status, confirms }) => (
    <Page title={<Locale.VolunteerHours />} lede={<Locale.HoursLede />}>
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

import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { IndexRow, IndexRowMeta, IndexRows, IndexRowsList, IndexRowTitle, IndexRowTitleLink } from '@fairgarden/design/content/index-rows'
import { LocaleFriends } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/friends/_locales'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { friendsOf, type Friend } from '@fairgarden/members/lib/friends'
import { href } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import { listAccess } from '@fairgarden/members/lib/list-access'
import { memberInStanding, type PageProps } from '@fairgarden/members/lib/member-page'
import { Note, Page, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { pageOf } from '@fairgarden/members/lib/username'
import { friend, type FriendStep } from './actions'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.Friends.text() }
}

/** Some of them, each with what can be done about it. */
function People({ id, people, children }: { id: string; people: readonly Friend[]; children?: (one: Friend) => ReactNode }) {
  return (
    <IndexRows kind="article" render={<div />}>
      <IndexRowsList id={id}>
        {people.map((one) => (
          <IndexRow key={one.id}>
            <IndexRowTitle render={<h3 />}>
              <IndexRowTitleLink render={<Link href={pageOf(one)} prefetch={false} />}>{one.name === null ? <Locale.NoName /> : <bdi>{one.name}</bdi>}</IndexRowTitleLink>
            </IndexRowTitle>
            {children ? <IndexRowMeta render={<div />}>{children(one)}</IndexRowMeta> : null}
          </IndexRow>
        ))}
      </IndexRowsList>
    </IndexRows>
  )
}

/** A member's friends here, who asks to be one, and whom they asked. Theirs alone: nobody else is shown any of it, or how many there are. */
export default async function FriendsPage({ params, searchParams }: PageProps) {
  const { site, place, member } = await memberInStanding({ params, searchParams }, '/friends')
  // Shown no more than the list shows: where that is closed to them, it says why.
  if (!(await listAccess(place.tenant)).isOpen) redirect(href('/list', place))
  const { friends, asks, asked } = await friendsOf(site.tenant, member.sub, place.locale ?? 'en')
  const step = (one: Friend, is: FriendStep, words: ReactNode) => (
    <form action={friend.bind(null, place, { step: is, whose: member.id, other: one.id, from: 'friends' })}>
      <Button type="submit" size="sm" variant={is === 'add' ? undefined : 'text'}>
        {words}
      </Button>
    </form>
  )
  return (
    <Page title={<Locale.Friends />} lede={<Locale.FriendsLede />}>
      {asks.length > 0 ? (
        <Section title={<LocaleFriends.WhoAsks />}>
          <People id="asks" people={asks}>
            {(one) => (
              <Stack row>
                {step(one, 'add', <Locale.AddFriend />)}
                {step(one, 'decline', <Locale.NotNow />)}
              </Stack>
            )}
          </People>
        </Section>
      ) : null}
      {friends.length > 0 ? (
        <People id="friends" people={friends} />
      ) : (
        <p>
          <LocaleFriends.NoFriends />{' '}
          <TextLink render={<Link href="/list" />}>
            <Locale.MemberList />
          </TextLink>
        </p>
      )}
      {asked.length > 0 ? (
        <Section title={<LocaleFriends.Waiting />}>
          <People id="asked" people={asked} />
        </Section>
      ) : null}
      {friends.length > 0 ? (
        <Note>
          <LocaleFriends.EndNote />
        </Note>
      ) : null}
    </Page>
  )
}

import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { isConfirmer } from '@fairgarden/members/lib/confirmer'
import { friendshipWith } from '@fairgarden/members/lib/friends'
import { href } from '@fairgarden/members/lib/href'
import { listAccess } from '@fairgarden/members/lib/list-access'
import { personFor, type Person } from '@fairgarden/members/lib/listing'
import { memberInStanding, type PageProps } from '@fairgarden/members/lib/member-page'
import { inStanding } from '@fairgarden/members/lib/standing'
import { pathOf } from '@fairgarden/members/lib/username'
import { viewerOf } from '@fairgarden/members/lib/viewer'
import { Closed } from '../_ui/Closed'
import { NobodyHere } from '../_ui/NobodyHere'
import { PersonSheet } from '../_ui/PersonSheet'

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
  return { title: person ? (person.name ?? (await Locale.NoName.text())) : await Locale.MemberList.text(), robots: { index: false, follow: false, noarchive: true } }
}

/** One member. Whoever has a username is at that address, here and on their name tag: this leads on to it. */
export default async function PersonPage({ params }: { params: Params }) {
  const { id } = await params
  const { site, place, member } = await memberInStanding(params, `/list/${id}`)
  const [person, { isOpen, reasons }] = await Promise.all([personAt(place.tenant, id), listAccess(place.tenant)])
  // Their own page is theirs to see, whoever else may. Of any other it is not even said whether there is one.
  if (!isOpen && !person) return <Closed reasons={reasons} />
  if (!person) return <NobodyHere />
  if (person.username) redirect(href(pathOf(person.username), place))
  return <PersonSheet person={person} isInList={isOpen} friendship={person.isYou ? 'none' : await friendshipWith(site.tenant, member.sub, id)} whose={member.id} place={place} />
}

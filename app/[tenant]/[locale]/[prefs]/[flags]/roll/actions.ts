'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { href, type Place } from '@fairgarden/members/lib/href'
import { sentBack, type Kept } from '@fairgarden/members/lib/kept-form'
import { dayIn, emailIn, LONGEST, LONGEST_LIST, peopleIn, rolesIn, type Person } from '@fairgarden/members/lib/member-list'
import { unkept } from '@fairgarden/members/lib/opened'
import { correct, findListed, inviteAgain, inviteEveryone, putDown, sayKind, takeOff, type PutDown } from '@fairgarden/members/lib/organization'
import { foundersIn, hasRules } from '@fairgarden/members/lib/policy'
import { listing } from '@fairgarden/members/lib/positions'
import { keeperAt, type Keeper } from '@fairgarden/members/lib/roll-keeper'
import type { Site } from '@fairgarden/members/lib/site'

/*
 * What whoever sets the organization up does, and what is done to the list
 * later. As in `../actions.ts`, whose list it is comes from the session.
 */

/** Whoever sets it up, while they do, on that page. */
const organizerAt = async (place: Place, page: string): Promise<Keeper> => {
  const keeper = await keeperAt(place, 'Confirm', page)
  if (!keeper.settingUp) redirect(href('/', place))
  return keeper
}

/** The page of the list, and the one of somebody on it. */
const LIST = '/roll'
const pageOf = (id: string) => `${LIST}/${encodeURIComponent(id)}`

const goTo: (path: string, place: Place) => never = (path, place) => {
  revalidatePath(href('/', place), 'layout')
  redirect(href(path, place))
}

export async function answerKind(place: Place, form: FormData): Promise<void> {
  const { site, session } = await organizerAt(place, '/')
  const kind = form.get('kind')
  if (kind === 'existing' || kind === 'new') await sayKind(site.tenant, session, { kind, advises: form.get('whose') === 'other' })
  goTo('/', place)
}

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim()

const personIn = (form: FormData): Person | undefined => {
  const email = emailIn(text(form, 'email'))
  const name = text(form, 'name').slice(0, LONGEST) || email
  return name ? { name, email, roles: rolesIn(text(form, 'roles')), since: dayIn(text(form, 'since')) } : undefined
}

/** Whether there is something in the box that no address can be read from: whoever is on the list without one is never invited. */
const isUnread = (form: FormData) => text(form, 'email') !== '' && emailIn(text(form, 'email')) === null

const asListed = async <Of extends Person>(site: Site, people: readonly Of[]): Promise<(Of & PutDown)[]> => {
  const listed = await listing(site)
  return people.map((person) => ({ ...person, ...listed(person.roles) }))
}

const add = async (place: Place, people: readonly Person[]): Promise<never> => {
  const { site } = await organizerAt(place, LIST)
  const { added, shared } = await putDown(site.tenant, await asListed(site, people))
  goTo(`${LIST}?${new URLSearchParams({ added: String(added), ...(shared.length > 0 ? { shared: String(shared.length) } : {}) })}`, place)
}

export async function addPerson(place: Place, _before: Kept, form: FormData): Promise<Kept> {
  const refused = await unkept(place, LIST, form)
  if (refused) return refused
  if (isUnread(form)) return sentBack(form, { wrong: { email: 'unread' } })
  const person = personIn(form)
  return add(place, person ? [person] : [])
}

export async function addList(place: Place, _before: Kept, form: FormData): Promise<Kept> {
  const refused = await unkept(place, LIST, form)
  if (refused) return refused
  return add(place, peopleIn(text(form, 'people').slice(0, LONGEST_LIST)))
}

/** Everyone the founding agreement names: their addresses are not in it, and are asked for here. */
export async function bringFounders(place: Place): Promise<void> {
  const { site } = await organizerAt(place, '/')
  await add(place, peopleIn((await foundersIn(site)) ?? ''))
}

export async function savePerson(place: Place, id: string, _before: Kept, form: FormData): Promise<Kept> {
  const refused = await unkept(place, pageOf(id), form)
  if (refused) return refused
  const { site } = await keeperAt(place, 'Confirm', pageOf(id))
  if (isUnread(form)) return sentBack(form, { wrong: { email: 'unread' } })
  const person = personIn(form)
  const [listed] = person ? await asListed(site, [person]) : []
  const isSaved = !listed || (await correct(site.tenant, String(id), { ...listed, status: form.get('status') === 'probationary' ? 'probationary' : 'active' }))
  return isSaved ? goTo(LIST, place) : sentBack(form, { wrong: { email: 'taken' } })
}

export async function removePerson(place: Place, id: string): Promise<void> {
  const { site } = await keeperAt(place, 'Confirm', pageOf(id))
  await takeOff(site.tenant, String(id))
  goTo(LIST, place)
}

/** Send the invitations, and with them open the site to everybody. Whether there are rules to join by is asked again here. */
export async function invite(place: Place, _before: Kept, form: FormData): Promise<Kept> {
  const refused = await unkept(place, '/', form)
  if (refused) return refused
  const { site, session } = await organizerAt(place, '/')
  if (!(await hasRules(site))) goTo('/', place)
  const { sent, failed } = await inviteEveryone(site, session, place.locale, text(form, 'organization').slice(0, LONGEST) || null)
  return goTo(`/?${new URLSearchParams({ sent: String(sent), ...(failed > 0 ? { failed: String(failed) } : {}) })}`, place)
}

/** Invite somebody who was not, or whose invitation went astray. Only once the rest have been. */
export async function invitePerson(place: Place, id: string): Promise<void> {
  const { site, settingUp } = await keeperAt(place, 'Confirm', pageOf(id))
  const listed = settingUp ? undefined : await findListed(site.tenant, String(id))
  if (!listed || listed.claimedBy) goTo(LIST, place)
  const sent = await inviteAgain(site, listed!, place.locale)
  goTo(`${pageOf(id)}?${sent ? 'sent=1' : 'error=not-sent'}`, place)
}

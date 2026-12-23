'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { href, type Place } from '@fairgarden/members/lib/href'
import { dayIn, emailIn, LONGEST, LONGEST_LIST, peopleIn, rolesIn, type Person } from '@fairgarden/members/lib/member-list'
import { correct, findListed, inviteAgain, inviteEveryone, putDown, sayKind, takeOff } from '@fairgarden/members/lib/organization'
import { foundersIn, hasRules } from '@fairgarden/members/lib/policy'
import { keeperAt, type Keeper } from '@fairgarden/members/lib/roll-keeper'
import { signInAgain } from '@fairgarden/members/lib/signals'

/*
 * What whoever sets the organization up does, and what is done to the list
 * later. As in `../actions.ts`, whose list it is comes from the session.
 */

/** Whoever sets it up, while they do. */
const organizerAt = async (place: Place): Promise<Keeper> => {
  const keeper = await keeperAt(place, 'Confirm')
  if (!keeper.settingUp) redirect(href('/', place))
  return keeper
}

const goTo = (path: string, place: Place): never => {
  revalidatePath(href('/', place), 'layout')
  redirect(href(path, place))
}

export async function answerKind(place: Place, form: FormData): Promise<void> {
  const { site, session } = await organizerAt(place)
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

const add = async (place: Place, people: readonly Person[], back = '/roll') => {
  const { site } = await organizerAt(place)
  const { added, shared } = await putDown(site.tenant, people)
  goTo(`${back}?${new URLSearchParams({ added: String(added), ...(shared.length > 0 ? { shared: String(shared.length) } : {}) })}`, place)
}

export async function addPerson(place: Place, form: FormData): Promise<void> {
  const person = personIn(form)
  await add(place, person ? [person] : [])
}

export async function addList(place: Place, form: FormData): Promise<void> {
  await add(place, peopleIn(text(form, 'people').slice(0, LONGEST_LIST)))
}

/** Everyone the founding agreement names: their addresses are not in it, and are asked for here. */
export async function bringFounders(place: Place): Promise<void> {
  const { site } = await organizerAt(place)
  await add(place, peopleIn((await foundersIn(site)) ?? ''))
}

export async function savePerson(place: Place, id: string, form: FormData): Promise<void> {
  const { site } = await keeperAt(place, 'Confirm')
  const person = personIn(form)
  const saved = !person || (await correct(site.tenant, String(id), { ...person, status: form.get('status') === 'probationary' ? 'probationary' : 'active' }))
  goTo(saved ? '/roll' : `/roll/${encodeURIComponent(id)}?error=taken`, place)
}

export async function removePerson(place: Place, id: string): Promise<void> {
  const { site } = await keeperAt(place, 'Confirm')
  await takeOff(site.tenant, String(id))
  goTo('/roll', place)
}

/** Send the invitations, and with them open the site to everybody. Whether there are rules to join by is asked again here. */
export async function invite(place: Place, form: FormData): Promise<void> {
  const { site, session } = await organizerAt(place)
  if (!(await hasRules(site))) goTo('/', place)
  const { sent, failed, done } = await inviteEveryone(site, session, place.locale, text(form, 'organization').slice(0, LONGEST) || null)
  // They wrote its documents as an officer, and are a member from now on, or its advisor.
  if (done) await signInAgain(site, session.sub)
  goTo(`/?${new URLSearchParams({ sent: String(sent), ...(failed > 0 ? { failed: String(failed) } : {}) })}`, place)
}

/** Invite somebody who was not, or whose invitation went astray. Only once the rest have been. */
export async function invitePerson(place: Place, id: string): Promise<void> {
  const { site, settingUp } = await keeperAt(place, 'Confirm')
  const listed = settingUp ? undefined : await findListed(site.tenant, String(id))
  if (!listed || listed.claimedBy) goTo('/roll', place)
  const sent = await inviteAgain(site, listed!, place.locale)
  goTo(`/roll/${encodeURIComponent(id)}?${sent ? 'sent=1' : 'error=not-sent'}`, place)
}

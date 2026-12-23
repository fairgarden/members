'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { askAdvisor, endAdvisor } from '@fairgarden/members/lib/advisors'
import { inStanding } from '@fairgarden/members/lib/confirmer'
import { href, type Place } from '@fairgarden/members/lib/href'
import { emailIn, LONGEST } from '@fairgarden/members/lib/member-list'
import { findMember } from '@fairgarden/members/lib/members'
import { mayConfirm } from '@fairgarden/members/lib/policy'
import { currentSession } from '@fairgarden/members/lib/session'
import { signInAgain } from '@fairgarden/members/lib/signals'
import type { Site } from '@fairgarden/members/lib/site'
import { siteOf } from '@fairgarden/members/lib/site-request'

/** Whoever the documents have let people in, asked again as they act. As in `../actions.ts`, who that is comes from the session. */
const confirmerAt = async (place: Place): Promise<Site> => {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) redirect(href('/?error=expired', place))
  const member = await findMember(site.tenant, session.sub)
  if (!member || !inStanding(member) || !(await mayConfirm(site, member, 'Confirm'))) redirect(href('/', place))
  return site
}

const back = (place: Place, said: string): never => {
  revalidatePath(href('/', place), 'layout')
  redirect(href(`/advisors?said=${said}`, place))
}

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim().slice(0, LONGEST)

export async function ask(place: Place, form: FormData): Promise<void> {
  const site = await confirmerAt(place)
  const email = emailIn(String(form.get('email') ?? ''))
  if (!email) back(place, 'not-sent')
  back(place, await askAdvisor(site, { name: text(form, 'name') || email!, email: email!, organization: text(form, 'organization') || null }, place.locale))
}

export async function end(place: Place, id: string): Promise<void> {
  const site = await confirmerAt(place)
  const ended = await endAdvisor(site.tenant, String(id))
  if (ended) await signInAgain(site, ended)
  back(place, 'ended')
}

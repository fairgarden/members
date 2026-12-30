'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { askAdvisor, endAdvisor } from '@fairgarden/members/lib/advisors'
import { inStanding } from '@fairgarden/members/lib/standing'
import { href, type Place } from '@fairgarden/members/lib/href'
import { sentBack, type Kept } from '@fairgarden/members/lib/kept-form'
import { emailIn, LONGEST } from '@fairgarden/members/lib/member-list'
import { findMember } from '@fairgarden/members/lib/members'
import { signInFirst, unkept } from '@fairgarden/members/lib/opened'
import { mayConfirm } from '@fairgarden/members/lib/policy'
import { currentSession } from '@fairgarden/members/lib/session'
import type { Site } from '@fairgarden/members/lib/site'
import { siteOf } from '@fairgarden/members/lib/site-request'

const PAGE = '/advisors'

/** Whoever the documents have let people in, asked again as they act. As in `../actions.ts`, who that is comes from the session. */
const confirmerAt = async (place: Place): Promise<Site> => {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  if (!session) return signInFirst(place, PAGE)
  const member = await findMember(site.tenant, session.sub)
  if (!member || !inStanding(member) || !(await mayConfirm(site, member, 'Confirm'))) redirect(href('/', place))
  return site
}

const back = (place: Place, said: string): never => {
  revalidatePath(href('/', place), 'layout')
  redirect(href(`${PAGE}?said=${said}`, place))
}

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim().slice(0, LONGEST)

export async function ask(place: Place, _before: Kept, form: FormData): Promise<Kept> {
  const refused = await unkept(place, PAGE, form)
  if (refused) return refused
  const site = await confirmerAt(place)
  const email = emailIn(String(form.get('email') ?? ''))
  if (!email) return sentBack(form, { wrong: { email: 'unread' } })
  const became = await askAdvisor(site, { name: text(form, 'name') || email, email, organization: text(form, 'organization') || null }, place.locale)
  if (became === 'sent') return back(place, 'sent')
  return sentBack(form, became === 'member' ? { wrong: { email: 'member' } } : { said: became })
}

export async function end(place: Place, id: string): Promise<void> {
  const site = await confirmerAt(place)
  await endAdvisor(site.tenant, String(id))
  back(place, 'ended')
}

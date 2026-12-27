'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { chosenIn } from '@fairgarden/members/lib/chosen'
import { memberById } from '@fairgarden/members/lib/hours'
import { LONGEST_REASON, wordsOf } from '@fairgarden/members/lib/hours-written'
import { href, type Place } from '@fairgarden/members/lib/href'
import { broughtByEach, changeMembership, isStatus, rolesHere, saidIn, saidOf, standingKey, type RoleBrings } from '@fairgarden/members/lib/membership'
import type { Member } from '@fairgarden/members/lib/members'
import { openedBy, type NotTaken } from '@fairgarden/members/lib/opened'
import { mayConfirm } from '@fairgarden/members/lib/policy'
import { rolesFrom, rolesWritten, rolesWrong, type RolesWrong } from '@fairgarden/members/lib/roles'
import { inStanding } from '@fairgarden/members/lib/standing'

/** What became of changing what a member is here. */
export interface ChangeState {
  /** `brings`: a role lets whoever has it do something here that they have not read, which is said before it is given. */
  error?: NotTaken | 'wrong' | 'changed' | 'own' | 'brings'
  wrong?: { because?: 'missing' | 'too-long'; another?: RolesWrong }
  brings?: RoleBrings[]
  /** What was said of those roles, for the next time it is sent: that it was read. */
  agreed?: string
  /** What was picked and written, given back where it was not taken. */
  typed?: { status: Member['status'] | ''; roles: string[]; another: string; because: string }
  whose?: string
  drawn?: string
  at?: number
}

/** Change a member's status and roles, as whoever may let people in, with a reason that the member reads. */
export async function change(place: Place, id: string, _before: ChangeState, form: FormData): Promise<ChangeState> {
  const status = chosenIn(form, 'status')[0]
  const typed = { status: isStatus(status) ? status : ('' as const), roles: chosenIn(form, 'roles').slice(0, 100), another: String(form.get('another') ?? '').slice(0, 1000), because: String(form.get('because') ?? '').slice(0, 4000) }
  const sent = { typed, whose: String(form.get('whose') ?? '').slice(0, 64), drawn: String(form.get('drawn') ?? '').slice(0, 4000), at: Date.now() }
  const { site, member, refused } = await openedBy(place, form)
  if (refused) return { ...sent, error: refused }
  // Asked first, and again as it is made: to anybody else it isn't said whether there is such a member.
  const theirs = inStanding(member) && (await mayConfirm(site, member, 'Preview')) ? await memberById(site.tenant, String(id)) : undefined
  if (!theirs) redirect(href('/', place))
  if (theirs.sub === member.sub) return { ...sent, error: 'own' }
  if (!isStatus(typed.status) || !sent.drawn) return { ...sent, error: 'outdated' }
  const [because, roles] = [wordsOf(typed.because), rolesFrom([...typed.roles, ...rolesWritten(typed.another)])]
  const [had, offered] = [theirs.roles, await rolesHere(site, place.locale ?? 'en')].map((some) => new Set(some.map((role) => role.toLowerCase())))
  const isNew = (role: string) => !had.has(role.toLowerCase())
  const wrong = {
    because: !because ? ('missing' as const) : because.length > LONGEST_REASON ? ('too-long' as const) : undefined,
    another: rolesWrong(roles, roles.filter((role) => isNew(role) && !offered.has(role.toLowerCase())), theirs.roles),
  }
  if (wrong.because || wrong.another) return { ...sent, error: 'wrong', wrong }
  // One that is picked said beside it what it brings, as the form was drawn. One that is written, or that brings more by now, does here, before it is given.
  const [picked, noted, agreed] = [new Set(typed.roles.map((role) => role.toLowerCase())), saidIn(form.get('noted')), saidIn(form.get('agreed'))]
  const isRead = ({ role, rights }: RoleBrings, ...said: Map<string, string[]>[]) => rights.every((right) => said.some((one) => one.get(role.toLowerCase())?.includes(right)))
  const brings = (await broughtByEach(site, roles.filter(isNew))).filter((one) => !isRead(one, ...(picked.has(one.role.toLowerCase()) ? [noted] : [])))
  if (brings.some((one) => !isRead(one, agreed))) return { ...sent, error: 'brings', brings, agreed: saidOf(brings) }
  const outcome = await changeMembership(site, member.sub, theirs.sub, { status: typed.status, roles, because }, sent.drawn)
  if (outcome === 'own') return { ...sent, error: 'own' }
  if (outcome === 'not-yours' || outcome === 'gone') redirect(href('/', place))
  revalidatePath(href('/', place), 'layout')
  if (outcome !== 'done') return { ...sent, error: 'changed', drawn: standingKey(outcome.changed) }
  // To their page, which has the change under what they are now.
  redirect(href(`/list/${theirs.id}`, place))
}

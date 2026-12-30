'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { chosenIn } from '@fairgarden/members/lib/chosen'
import { memberById } from '@fairgarden/members/lib/hours'
import { LONGEST_REASON, wordsOf } from '@fairgarden/members/lib/hours-written'
import { href, type Place } from '@fairgarden/members/lib/href'
import { changeMembership, committeesOffered, isStatus, saidIn, standingKey } from '@fairgarden/members/lib/membership'
import type { Member } from '@fairgarden/members/lib/members'
import { openedBy, type NotTaken } from '@fairgarden/members/lib/opened'
import { mayConfirm } from '@fairgarden/members/lib/policy'
import { inStanding } from '@fairgarden/members/lib/standing'

/** What became of changing what a member is here. */
export interface ChangeState {
  error?: NotTaken | 'wrong' | 'changed' | 'own'
  wrong?: { because?: 'missing' | 'too-long' }
  /** What was picked and written, given back where it was not taken. */
  typed?: { status: Member['status'] | ''; committees: string[]; because: string }
  whose?: string
  drawn?: string
  at?: number
}

/** Change a member's status and which committees they are on, as whoever may let people in, with a reason that the member reads. */
export async function change(place: Place, id: string, _before: ChangeState, form: FormData): Promise<ChangeState> {
  const status = chosenIn(form, 'status')[0]
  const typed = { status: isStatus(status) ? status : ('' as const), committees: chosenIn(form, 'committees').slice(0, 1000), because: String(form.get('because') ?? '').slice(0, 4000) }
  const sent = { typed, whose: String(form.get('whose') ?? '').slice(0, 64), drawn: String(form.get('drawn') ?? '').slice(0, 4000), at: Date.now() }
  const { site, member, refused } = await openedBy(place, form)
  if (refused) return { ...sent, error: refused }
  // Asked first, and again as it is made: to anybody else it isn't said whether there is such a member.
  const theirs = inStanding(member) && (await mayConfirm(site, member, 'Preview')) ? await memberById(site.tenant, String(id)) : undefined
  if (!theirs) redirect(href('/', place))
  if (theirs.sub === member.sub) return { ...sent, error: 'own' }
  if (!isStatus(typed.status) || !sent.drawn) return { ...sent, error: 'outdated' }
  const because = wordsOf(typed.because)
  if (!because || because.length > LONGEST_REASON) return { ...sent, error: 'wrong', wrong: { because: because ? 'too-long' : 'missing' } }
  // The form had the committees that could be read as it was drawn: one that it didn't have stays as it is.
  const noted = saidIn(form.get('noted'))
  const all = (await committeesOffered(site, theirs, place.locale ?? 'en')).filter(({ id: goesBy }) => noted.has(goesBy))
  // Beside each it said what being on it brings. Where that is more by now, or the committee is gone or an office by its name, they read it again first.
  const isRead = (picked: string) => all.some(({ id: goesBy, isOn, isOffice, rights }) => goesBy === picked && (isOn || (!isOffice && rights.every((right) => noted.get(picked)?.includes(right)))))
  if (!typed.committees.every(isRead)) return { ...sent, error: 'outdated' }
  const outcome = await changeMembership(site, member.sub, theirs.sub, { status: typed.status, all, on: typed.committees, because }, sent.drawn)
  if (outcome === 'own') return { ...sent, error: 'own' }
  if (outcome === 'not-yours' || outcome === 'gone') redirect(href('/', place))
  revalidatePath(href('/', place), 'layout')
  if (outcome !== 'done') return { ...sent, error: 'changed', drawn: standingKey(outcome.changed) }
  // To their page, which has the change under what they are now.
  redirect(href(`/list/${theirs.id}`, place))
}

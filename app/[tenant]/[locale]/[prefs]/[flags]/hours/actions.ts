'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { chosenIn } from '@fairgarden/members/lib/chosen'
import { answerAsked, changeHours, deleteHours, digestOf, findHours, logHours, memberById, putBack, strikeHours } from '@fairgarden/members/lib/hours'
import { latestFor, LONGEST_REASON, minutesIn, typedIn, wordsOf, writtenIn, yearNow, yearOf, type Typed, type Wrongs } from '@fairgarden/members/lib/hours-written'
import { href, type Place } from '@fairgarden/members/lib/href'
import { STAYS } from '@fairgarden/members/lib/kept-form'
import { listAnswerFor } from '@fairgarden/members/lib/list-access'
import { findMember, type Member } from '@fairgarden/members/lib/members'
import { signInFirst } from '@fairgarden/members/lib/opened'
import { mayConfirm } from '@fairgarden/members/lib/policy'
import { currentSession } from '@fairgarden/members/lib/session'
import type { Site } from '@fairgarden/members/lib/site'
import { siteOf } from '@fairgarden/members/lib/site-request'
import { inStanding } from '@fairgarden/members/lib/standing'

/**
 * What became of a form about volunteer hours: what went wrong is the form's
 * to say, in the page's language. Each is one member's, by their `id`, and is
 * taken from nobody else.
 */
export interface HoursState {
  /**
   * `wrong` is about some of its boxes; `gone`, an entry that is not there any
   * more, or was struck; `sent-before`, one that this form made, and that is
   * not as it left it. The last two are the browser's to say: there was no answer.
   */
  error?: 'signed-out' | 'someone-else' | 'on-hold' | 'theirs-on-hold' | 'outdated' | 'wrong' | 'changed' | 'gone' | 'sent-before' | 'not-sent' | 'failed'
  wrong?: Wrongs
  /** What they wrote, given back where it was not taken: without JavaScript the page is drawn again, and has nothing else to draw it from. */
  typed?: Typed
  with?: string[]
  whose?: string
  /** What tells this form from the next: one of them is one entry, however often it is sent. */
  form?: string
  /** How an entry stands now, for the next time it is sent. */
  drawn?: string
  /** Of one that was logged: which year it is in, and how many were asked whether they were there. */
  logged?: { year: number; asked: number }
  at?: number
}

/** What a form is sent with, and whoever sent it, if they may. */
const opened = async (place: Place, form: FormData) => {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  const whose = String(form.get('whose') ?? '').slice(0, 64)
  const sent = { typed: typedIn(form), with: chosenIn(form, 'with').slice(0, 2000), whose, form: String(form.get('form') ?? '').slice(0, 64), drawn: String(form.get('drawn') ?? '').slice(0, 64), at: Date.now() }
  const refuse = (error: NonNullable<HoursState['error']>) => ({ refused: { ...sent, error } satisfies HoursState, site, sent, member: undefined })
  if (!session) return refuse('signed-out')
  const member = await findMember(site.tenant, session.sub)
  // Nobody who is no member has any.
  if (!member) redirect(href('/', place))
  if (!whose) return refuse('outdated')
  if (member.id !== whose) return refuse('someone-else')
  if (!inStanding(member)) return refuse('on-hold')
  return { refused: undefined, site, sent, member }
}

const entryPage = (id: string) => `/hours/entry/${encodeURIComponent(id)}`

/** Every page that says how many hours somebody has, and the frame, which knows whether anything waits for them. */
const drawAgain = (place: Place) => revalidatePath(href('/', place), 'layout')

/** Log one's own, and ask whoever was there too. */
export async function log(place: Place, _before: HoursState, form: FormData): Promise<HoursState> {
  const { refused, site, sent, member } = await opened(place, form)
  if (refused) return refused
  return add(place, site, { member, sent, now: form.get('now') })
}

/** Log a member's for them, as whoever may let people in. It says so on it. */
export async function logFor(place: Place, id: string, _before: HoursState, form: FormData): Promise<HoursState> {
  const { refused, site, sent, member } = await opened(place, form)
  if (refused) return refused
  const theirs = await memberById(site.tenant, String(id))
  if (!theirs || theirs.sub === member.sub || !(await mayConfirm(site, member, 'Confirm'))) redirect(href('/hours', place))
  if (!inStanding(theirs)) return { ...sent, error: 'theirs-on-hold' }
  return add(place, site, { member: theirs, loggedBy: member.sub, sent, now: form.get('now') })
}

const add = async (place: Place, site: Site, { member, loggedBy = null, sent, now }: { member: Member; loggedBy?: string | null; sent: HoursState & { typed: Typed }; now: unknown }): Promise<HoursState> => {
  if (!sent.form) return { ...sent, error: 'outdated' }
  const written = writtenIn(sent.typed, latestFor(now))
  if ('wrong' in written) return { ...sent, error: 'wrong', wrong: written.wrong }
  // Whom they can see in the list, asked again: the form could name anybody.
  const seesOthers = loggedBy === null && (sent.with ?? []).length > 0 && (await listAnswerFor(site, member, await mayConfirm(site, member, 'Preview'))).isOpen
  const taken = await logHours(site.tenant, { sub: member.sub, form: sent.form, entry: written.entry, loggedBy, with: seesOthers ? sent.with : [] })
  drawAgain(place)
  // From now on it is a form of its own: what they wrote is a new entry, once they send it knowing that.
  if (taken === 'gone') return { ...sent, error: 'sent-before', form: randomUUID() }
  return { logged: { year: yearOf(written.entry.day), asked: taken.asked }, form: randomUUID(), at: sent.at }
}

/** Change one's own. */
export async function change(place: Place, id: string, _before: HoursState, form: FormData): Promise<HoursState> {
  const { refused, site, sent, member } = await opened(place, form)
  if (refused) return refused
  if (!sent.drawn) return { ...sent, error: 'outdated' }
  const written = writtenIn(sent.typed, latestFor(form.get('now')))
  if ('wrong' in written) return { ...sent, error: 'wrong', wrong: written.wrong }
  const settled = await changeHours(site.tenant, member.sub, String(id), written.entry, sent.drawn)
  if (settled === 'gone') return { ...sent, error: 'gone' }
  if (settled !== 'done') return { ...sent, error: 'changed', drawn: digestOf(settled.changed) }
  drawAgain(place)
  return { typed: sent.typed, drawn: digestOf(written.entry), at: sent.at }
}

/** Delete one's own. */
export async function remove(place: Place, id: string, year: number, form: FormData): Promise<void> {
  const { site, member, refused } = await opened(place, form)
  if (refused?.error === 'signed-out') return signInFirst(place, entryPage(id))
  if (member) {
    await deleteHours(site.tenant, member.sub, String(id))
    drawAgain(place)
  }
  redirect(href(`/hours/${Number(year)}`, place))
}

/** What became of an answer: `entry` is what they were asked about. */
export interface AnswerState extends Pick<HoursState, 'error' | 'wrong' | 'at'> {
  entry?: string
  /** Whether it is theirs now too. `already` is a no to what they had said yes to before. */
  is?: 'added' | 'not-added' | 'already'
  /** The year it is theirs in, where that is not this one. */
  year?: number
  /** How long they said, where that is other than they were asked. */
  hours?: string
  minutes?: string
}

/** Say whether they were there: theirs is as they read it, and as long as they say it was. Only a no in so many letters is one. */
export async function answer(place: Place, _before: AnswerState, form: FormData): Promise<AnswerState> {
  const { refused, site, sent, member } = await opened(place, form)
  const [entry, said] = [String(form.get('entry') ?? '').slice(0, 64), form.get('answer')]
  const { hours, minutes } = sent.typed
  const back = { entry, hours, minutes, at: sent.at }
  // What they were asked is not on a page that is drawn for nobody.
  if (refused?.error === 'signed-out' && !form.has(STAYS)) return signInFirst(place, '/hours')
  if (refused) return { ...back, error: refused.error }
  if (said === 'no') {
    const settled = await answerAsked(site.tenant, member.sub, entry, 'no')
    drawAgain(place)
    // Not there, and nobody asking any more: either way nothing is logged for them.
    return { entry, is: settled === 'theirs' ? 'already' : 'not-added', at: sent.at }
  }
  if (said !== 'yes' || !sent.drawn) return { ...back, error: 'outdated' }
  const long = minutesIn(sent.typed)
  if ('wrong' in long) return { ...back, error: 'wrong', wrong: long.wrong }
  const settled = await answerAsked(site.tenant, member.sub, entry, { minutes: long.minutes, drawn: sent.drawn, latest: latestFor(form.get('now')) })
  if (typeof settled === 'object' && 'wrong' in settled) return { ...back, error: 'wrong', wrong: settled.wrong }
  drawAgain(place)
  // As it is now, with how long that is, unless they had said another length.
  if (typeof settled === 'object') return { ...(String(long.minutes) === form.get('was') ? { entry, at: sent.at } : back), error: 'changed' }
  if (settled === 'gone') return { ...back, error: 'gone' }
  const day = (await findHours(site.tenant, entry))?.day
  return { entry, is: 'added', at: sent.at, ...(day && yearOf(day) !== yearNow() ? { year: yearOf(day) } : {}) }
}

/** What became of striking an entry. */
export interface StrikeState extends Pick<HoursState, 'error' | 'at' | 'drawn' | 'whose'> {
  /** What is wrong with the reason. */
  wrong?: 'missing' | 'too-long'
  because?: string
}

/** Have another member's entry count for nothing, as whoever may let people in. */
export async function strike(place: Place, id: string, _before: StrikeState, form: FormData): Promise<StrikeState> {
  const { refused, site, sent, member } = await opened(place, form)
  const because = wordsOf(String(form.get('because') ?? '').slice(0, 4000))
  const back = { because, whose: sent.whose, drawn: sent.drawn, at: sent.at }
  if (refused) return { ...back, error: refused.error }
  if (!(await mayConfirm(site, member, 'Confirm'))) redirect(href('/hours', place))
  if (!because || because.length > LONGEST_REASON) return { ...back, error: 'wrong', wrong: because ? 'too-long' : 'missing' }
  const settled = await strikeHours(site.tenant, member.sub, String(id), because, sent.drawn)
  if (settled === 'gone') return { ...back, error: 'gone' }
  if (settled !== 'done') {
    drawAgain(place)
    return { ...back, error: 'changed', drawn: digestOf(settled.changed) }
  }
  drawAgain(place)
  redirect(href(entryPage(id), place))
}

/** Have an entry that was struck count again, as whoever may strike one. Struck anew since they read it, it is shown as it is now, to be read first. */
export async function countAgain(place: Place, id: string, form: FormData): Promise<void> {
  const { site, member, refused } = await opened(place, form)
  if (refused?.error === 'signed-out') return signInFirst(place, entryPage(id))
  if (member && (await mayConfirm(site, member, 'Confirm'))) {
    await putBack(site.tenant, member.sub, String(id), String(form.get('struck')))
    drawAgain(place)
  }
  redirect(href(entryPage(id), place))
}

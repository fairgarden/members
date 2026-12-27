'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { chosenIn } from '@fairgarden/members/lib/chosen'
import { wordsOf } from '@fairgarden/members/lib/hours-written'
import { href, type Place } from '@fairgarden/members/lib/href'
import { STAYS } from '@fairgarden/members/lib/kept-form'
import { openedBy, signInFirst, type NotTaken } from '@fairgarden/members/lib/opened'
import { hasDues, mayConfirm, mayKeepDues } from '@fairgarden/members/lib/policy'
import { isAbout, LONGEST_LINE, REMINDER_WORDS, type ReminderAbout } from '@fairgarden/members/lib/reminder-written'
import { leftOf, putAway, sendReminders } from '@fairgarden/members/lib/reminders'
import { inStanding } from '@fairgarden/members/lib/standing'

/** What became of reminding somebody. */
export interface RemindState {
  error?: NotTaken | 'wrong'
  wrong?: { to?: 'missing'; line?: 'too-long' }
  typed?: { to: string[]; words: string; line: string }
  whose?: string
  /** How many went. */
  sent?: number
  at?: number
}

/** Remind members of what is left of the hours, as whoever may let people in; or of the dues, as whoever keeps that record. */
export async function remind(place: Place, about: ReminderAbout, _before: RemindState, form: FormData): Promise<RemindState> {
  const typed = { to: chosenIn(form, 'to').slice(0, 2000), words: chosenIn(form, 'words')[0]?.slice(0, 20) ?? '', line: String(form.get('line') ?? '').slice(0, 1000) }
  const back = { typed, whose: String(form.get('whose') ?? '').slice(0, 64), at: Date.now() }
  const { site, member, refused } = await openedBy(place, form)
  // Whom they can remind is not on a page that is drawn for nobody.
  if (refused === 'signed-out' && !form.has(STAYS)) return signInFirst(place, `/reminders/${about}`, { wrote: typed.line !== '' })
  if (refused) return { ...back, error: refused }
  const may = isAbout(about) && inStanding(member) && (about === 'dues' ? (await hasDues(site)) && (await mayKeepDues(site, member, 'Confirm')) : await mayConfirm(site, member, 'Confirm'))
  if (!may) redirect(href('/', place))
  const [words, line] = [REMINDER_WORDS.find((one) => one === typed.words) ?? REMINDER_WORDS[0], wordsOf(typed.line).replace(/\s+/g, ' ')]
  const wrong = { ...(typed.to.length === 0 ? { to: 'missing' as const } : {}), ...(line.length > LONGEST_LINE ? { line: 'too-long' as const } : {}) }
  if (Object.keys(wrong).length > 0) return { ...back, error: 'wrong', wrong }
  // As it is by now: somebody has paid, asked or left since the page was opened.
  const left = new Set((await leftOf(site, member, about, place.locale ?? 'en')).map(({ id }) => id))
  const sent = await sendReminders(site.tenant, member.sub, { to: typed.to.filter((id) => left.has(id)), about, words, line: line || null })
  revalidatePath(href('/', place), 'layout')
  return { sent, at: back.at }
}

/** Put one's own away. */
export async function away(place: Place, id: string, form: FormData): Promise<void> {
  const { site, member, refused } = await openedBy(place, form)
  if (refused === 'signed-out') return signInFirst(place, '/events/reminders')
  if (member) {
    await putAway(site.tenant, member.sub, String(id))
    revalidatePath(href('/', place), 'layout')
  }
  redirect(href('/events/reminders', place))
}

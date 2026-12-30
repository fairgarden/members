'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { administeringAt } from '@fairgarden/members/lib/administrator'
import {
  changeFormDraft,
  DraftRefusedError,
  dropFormDraft,
  findFormDraft,
  formAtProcedure,
  isCurrent,
  isUnfinished,
  keepOverCurrent,
  kindOf,
  MOST,
  moved,
  partIn,
  PART_KINDS,
  putAt,
  sendForm,
  startFormDraft,
} from '@fairgarden/members/lib/form-drafts'
import { href, type Place } from '@fairgarden/members/lib/href'
import { sentBack, type Kept } from '@fairgarden/members/lib/kept-form'
import { unkept } from '@fairgarden/members/lib/opened'

/*
 * What whoever looks after the application does to it. A change is put
 * together here, as theirs, and sent to procedure. `seen` is the version of it
 * their page was made from: what they press there says nothing of a later one.
 */

const PAGE = '/application-form'

const back: (place: Place, error?: string) => never = (place, error) => {
  revalidatePath(href(PAGE, place))
  redirect(href(error ? `${PAGE}?${new URLSearchParams({ error })}` : PAGE, place))
}

/** Start changing it, from what procedure has now. */
export async function startChanging(place: Place): Promise<void> {
  const { site, member } = await administeringAt(place, PAGE)
  const there = await formAtProcedure(site, member.sub)
  // Approved, it changes no more: the next change starts from it, once it is in force.
  if (there?.status.granted && !there.status.keptElsewhere && there.items[0]?.status?.state !== 'approved') await startFormDraft(site.tenant, member.sub, there)
  back(place)
}

export async function movePart(place: Place, seen: number, index: number, by: -1 | 1): Promise<void> {
  const { site, member } = await administeringAt(place, PAGE)
  await changeFormDraft(site.tenant, member.sub, Number(seen), (parts) => moved(parts, Number(index), by === -1 ? -1 : 1))
  // Where they are on the page is kept: nothing else on it has changed.
  revalidatePath(href(PAGE, place))
}

/** Save one part of it: the one at `index`, or a new one of some kind. */
export async function savePart(place: Place, seen: number, which: number | string, _before: Kept, form: FormData): Promise<Kept> {
  const refused = await unkept(place, `${PAGE}/${typeof which === 'number' ? which + 1 : `new-${encodeURIComponent(which)}`}`, form)
  if (refused) return refused
  const { site, member } = await administeringAt(place, PAGE)
  await changeFormDraft(site.tenant, member.sub, Number(seen), (parts) => {
    const index = typeof which === 'number' ? which : undefined
    const before = index === undefined ? undefined : parts[index]
    if (index !== undefined && !before) return parts
    const kind = before ? kindOf(before) : PART_KINDS.find((one) => one === which)
    if (!kind) return parts
    const among = parts.filter((_, at) => at !== index)
    const part = partIn(form, kind, { before, among })
    // With nothing said there is no such part to add, and one that was there stays as it was.
    if (!part) return parts
    const place = Number.parseInt(String(form.get('place') ?? ''), 10)
    return putAt(among, part, Number.isInteger(place) && place >= 0 ? place : (index ?? among.length))
  })
  return back(place)
}

export async function removePart(place: Place, seen: number, index: number): Promise<void> {
  const { site, member } = await administeringAt(place, PAGE)
  await changeFormDraft(site.tenant, member.sub, Number(seen), (parts) => parts.filter((_, at) => at !== index))
  back(place)
}

/** Keep what they wrote, over what somebody else has changed since. */
export async function keepMine(place: Place): Promise<void> {
  const { site, member } = await administeringAt(place, PAGE)
  const there = await formAtProcedure(site, member.sub)
  if (there?.status.granted) await keepOverCurrent(site.tenant, member.sub, there)
  back(place)
}

export async function discard(place: Place): Promise<void> {
  const { site, member } = await administeringAt(place, PAGE)
  await dropFormDraft(site.tenant, member.sub)
  back(place)
}

const ERRORS: Record<string, string> = { NotGranted: 'not_granted', NotTheirs: 'not_theirs', KeptElsewhere: 'kept_elsewhere', NothingChanged: 'nothing_changed', Invalid: 'invalid' }

/** Send it for approval, to where that is done. It is kept here until procedure has it. */
export async function send(place: Place, seen: number, _before: Kept, form: FormData): Promise<Kept> {
  const refused = await unkept(place, PAGE, form)
  if (refused) return refused
  const { site, member } = await administeringAt(place, PAGE)
  const draft = await findFormDraft(site.tenant, member.sub)
  if (!draft || draft.updatedAt.getTime() !== Number(seen) || draft.parts.some(isUnfinished)) return back(place)
  const there = await formAtProcedure(site, member.sub)
  if (!there) return sentBack(form, { said: 'unavailable' })
  // The page says so, and what can be done.
  if (there.status.granted && !isCurrent(draft, there)) return back(place)
  try {
    await sendForm(site, member.sub, draft, String(form.get('message') ?? '').trim().slice(0, MOST.message) || null)
  } catch (error) {
    if (!(error instanceof DraftRefusedError)) console.error('[members] procedure did not take the application', error)
    // Changed between then and now: the page finds that out by itself.
    if (error instanceof DraftRefusedError && error.reason === 'Conflict') return back(place)
    const why = (error instanceof DraftRefusedError ? ERRORS[error.reason] : undefined) ?? 'unavailable'
    // Nothing can be sent from here any more: the page says what to do.
    return ['not_granted', 'kept_elsewhere'].includes(why) ? back(place, why) : sentBack(form, { said: why })
  }
  await dropFormDraft(site.tenant, member.sub)
  return back(place)
}

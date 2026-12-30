'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { forgetAvailability, keepAvailability } from '@fairgarden/members/lib/availability'
import { afterDoing, DO, saidIn, typedIn, typedOf, type Typed, type Wrongs } from '@fairgarden/members/lib/availability-written'
import { href, type Place } from '@fairgarden/members/lib/href'
import { openedBy, signInFirst, type NotTaken } from '@fairgarden/members/lib/opened'

/** What became of somebody saying when they are free. */
export interface AvailabilityState {
  error?: NotTaken | 'wrong'
  wrong?: Wrongs
  /** What they said, given back: without JavaScript the page is drawn again, and has nothing else to draw it from. */
  typed?: Typed
  whose?: string
  /** The box to be at, where the form was only drawn again: with another time to fill in, say. */
  opensAt?: string
  /** It was drawn again with the times for volunteering in it, for them to say those next. */
  asksOther?: true
  /** It was kept, and not only drawn again. */
  isSaved?: true
  at?: number
}

/** Keep when a member is free. Without JavaScript this also gives them another time to fill in, takes one away, or asks for their other times for volunteering. */
export async function keepTimes(place: Place, _before: AvailabilityState, form: FormData): Promise<AvailabilityState> {
  const typed = typedIn(form)
  const back = { typed, whose: String(form.get('whose') ?? '').slice(0, 64), at: Date.now() }
  const { site, member, refused } = await openedBy(place, form)
  if (refused) return { ...back, error: refused }
  const drawn = afterDoing(typed, form.get(DO))
  if (drawn) return { ...back, ...drawn, ...(drawn.typed.volunteering && !typed.volunteering ? { asksOther: true } : {}) }
  const read = saidIn(typed)
  if ('wrong' in read) return { ...back, error: 'wrong', wrong: read.wrong }
  await keepAvailability(site.tenant, member.sub, read.said)
  // Every page: the frame knows whether anything waits for them.
  revalidatePath(href('/', place), 'layout')
  return { typed: typedOf(read.said), whose: back.whose, isSaved: true, at: back.at }
}

/** Take all of it back. */
export async function forgetTimes(place: Place, form: FormData): Promise<void> {
  const { site, member, refused } = await openedBy(place, form)
  if (refused === 'signed-out') return signInFirst(place, '/availability')
  if (member) {
    await forgetAvailability(site.tenant, member.sub)
    revalidatePath(href('/', place), 'layout')
  }
  redirect(href('/availability', place))
}

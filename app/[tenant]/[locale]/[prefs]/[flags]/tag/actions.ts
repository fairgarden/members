'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { href, type Place } from '@fairgarden/members/lib/href'
import { answerMet, takeBackMet } from '@fairgarden/members/lib/meetings'
import { findMember } from '@fairgarden/members/lib/members'
import { currentSession } from '@fairgarden/members/lib/session'
import { siteOf } from '@fairgarden/members/lib/site-request'

/** What came of an answer about two people who met. */
export interface MetState {
  /** `gone`: nothing waited for one any more. */
  is?: 'yes' | 'no' | 'gone' | 'taken-back'
  /** Which of them it was. */
  about?: string
  /** Whom it was about, by what the page called them. */
  name?: string | null
  /** The last three are the browser's to say: there was no answer. */
  error?: 'signed-out' | 'not-sent' | 'failed' | 'outdated'
  at?: number
}

/** They say whether they met somebody who wants to join. It is only ever asked of whom it names. */
export async function sayWhetherMet(place: Place, _before: MetState, form: FormData): Promise<MetState> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  const [about, answer, at] = [String(form.get('about') ?? '').slice(0, 64), form.get('answer'), Date.now()]
  if (!session) return { error: 'signed-out', about, at }
  const member = await findMember(site.tenant, session.sub)
  if (!member || (answer !== 'yes' && answer !== 'no')) redirect(href('/', place))
  const answered = await answerMet(site.tenant, member, about, answer === 'yes')
  revalidatePath(href('/', place), 'layout')
  return { is: answered ? answer : 'gone', about, name: answered?.name, at }
}

/** Somebody takes back that they met a member, who is not asked any more. */
export async function takeBack(place: Place, _before: MetState, form: FormData): Promise<MetState> {
  const site = await siteOf(place.tenant)
  const session = await currentSession(site)
  const [about, at] = [String(form.get('about') ?? '').slice(0, 64), Date.now()]
  if (!session) return { error: 'signed-out', about, at }
  const taken = await takeBackMet(site.tenant, session.sub, about)
  revalidatePath(href('/', place), 'layout')
  return { is: taken ? 'taken-back' : 'gone', about, name: taken?.name, at }
}

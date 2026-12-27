import { createHash } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { db } from './db.ts'
import { updateProfile, type Member } from './members.ts'
import { ANSWERS, askedOf, isTooLong, keptIn, profileIn, tidied, typedOf, type Answer, type Profile, type Typed } from './profile.ts'
import { members } from './schema.ts'

/**
 * Saving a profile, answer by answer: only what somebody changed. A form that
 * was open while another one was saved, on their phone or in another tab, has
 * old answers in it that they never touched. So each goes with a digest of
 * how it was drawn, and one that is as it was drawn says nothing.
 */

/** A digest of each answer a form was drawn with. One that is missing was not in the form. */
export type Drawn = Partial<Record<Answer, string>>

const digestOf = (answer: Answer, value: string): string => createHash('sha256').update(`${answer}\0${tidied(answer, value)}`).digest('base64url').slice(0, 22)

const digestsOf = (answers: readonly Answer[], typed: Partial<Typed>): Drawn => Object.fromEntries(answers.map((answer) => [answer, digestOf(answer, typed[answer] ?? '')]))

/** What to draw a member's form with, beside the answers. */
export const drawnFor = (member: Member): Drawn => digestsOf(askedOf(member), typedOf(member, 'en'))

/** What a form says it was drawn with; undefined where that is nothing to go by. */
export const drawnIn = (value: unknown): Drawn | undefined => {
  try {
    const found: unknown = JSON.parse(String(value))
    if (typeof found !== 'object' || found === null) return undefined
    const drawn = ANSWERS.flatMap((answer) => {
      const digest = (found as Record<string, unknown>)[answer]
      return typeof digest === 'string' ? [[answer, digest]] : []
    })
    return drawn.length > 0 ? Object.fromEntries(drawn) : undefined
  } catch {
    return undefined
  }
}

export type Saving =
  | {
      /** How the form is drawn now, with what they typed in it. */
      drawn: Drawn
      /** What they did not touch, and is not what their form has any more. */
      now: { typed: Partial<Typed>; drawn: Drawn }
    }
  | {
      /** Nothing was saved: it is another member's form; there is more than fits; or it was changed somewhere else, to something else. */
      refused: 'someone-else' | 'too-long' | 'changed'
      /** Which answers. */
      answers: Answer[]
      /** What to send it with again: now that they know what was changed, theirs is kept. */
      drawn: Drawn
      /** What was changed somewhere else, for whoever lets go of theirs. */
      now?: { typed: Partial<Typed>; drawn: Drawn }
    }

/**
 * Save what a member changed in a form. As it was drawn, an answer is left
 * alone, whatever is kept by now; changed, it is kept where nothing else came
 * between. Undefined for somebody who is no member.
 */
export const saveProfile = async (tenant: string, sub: string, form: { whose: string; typed: Partial<Typed>; drawn: Drawn; locale: string }): Promise<Saving | undefined> =>
  (await db()).transaction(async (tx) => {
    const [member] = await tx
      .select()
      .from(members)
      .where(and(eq(members.tenant, tenant), eq(members.sub, sub)))
      .for('no key update')
    if (!member) return undefined
    const { whose, typed, drawn } = form
    if (member.id !== whose) return { refused: 'someone-else', answers: [], drawn }

    const asked = ANSWERS.filter((answer) => drawn[answer] !== undefined && typed[answer] !== undefined)
    const [sent, kept] = [digestsOf(asked, typed), digestsOf(asked, typedOf(member, 'en'))]
    const changed = asked.filter((answer) => sent[answer] !== drawn[answer])
    const tooLong = changed.filter((answer) => isTooLong(answer, typed[answer]!))
    if (tooLong.length > 0) return { refused: 'too-long', answers: tooLong, drawn }
    const clashing = changed.filter((answer) => kept[answer] !== drawn[answer] && kept[answer] !== sent[answer])
    const keptNow = (answers: readonly Answer[]) => {
      const now = typedOf(member, form.locale)
      return { typed: Object.fromEntries(answers.map((answer) => [answer, now[answer]])), drawn: Object.fromEntries(answers.map((answer) => [answer, kept[answer]])) }
    }
    if (clashing.length > 0) return { refused: 'changed', answers: clashing, drawn: { ...drawn, ...keptNow(clashing).drawn }, now: keptNow(asked.filter((answer) => kept[answer] !== drawn[answer])) }

    if (changed.length > 0) {
      const next = profileIn({ ...typedOf(member, 'en'), ...Object.fromEntries(changed.map((answer) => [answer, typed[answer]])) })
      const columns = new Set(changed.map(keptIn))
      await updateProfile(tenant, sub, Object.fromEntries([...columns].map((column) => [column, next[column]])) as Partial<Profile>, tx)
    }
    return { drawn: { ...drawn, ...sent }, now: keptNow(asked.filter((answer) => !changed.includes(answer) && kept[answer] !== sent[answer])) }
  })

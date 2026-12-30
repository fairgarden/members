import { and, desc, eq, isNotNull, sql } from 'drizzle-orm'
import { chosenIn } from './chosen.ts'
import { db } from './db.ts'
import type { Question, Values } from './policy.ts'
import { answers, members, type Answered } from './schema.ts'
import type { Member } from './members.ts'

/**
 * What somebody answered on the organization's application. What is asked is
 * a policy of the organization's: see `applicationForm` in `policy.ts`. What
 * they answered is theirs, kept here for whoever looks them over, with each
 * question as it was asked.
 */

export type Answers = typeof answers.$inferSelect
export type { Answered } from './schema.ts'

/** As long as each can be. */
export const LONGEST: Record<Question['answer'], number> = { line: 300, phone: 60, address: 600, paragraph: 5000, 'yes-no': 3, one: 100, several: 100, agree: 3 }

/** Whether it is answered by picking, not by writing. */
const isPicked = (answer: Question['answer']) => answer === 'one' || answer === 'several' || answer === 'yes-no' || answer === 'agree'

/** What the answer to a question is sent as. */
export const boxOfQuestion = (id: string): string => `answer.${id}`

/** What a form that was sent says, of what is asked. What could be no answer to a question is none. */
export const answersIn = (form: FormData, questions: readonly Question[]): Answered[] => {
  const said = new Map<string, Answered>()
  for (const { id, asks, answer, options, when } of questions) {
    // Asked only of somebody who answered another so: what is left in it from before they changed that is nobody's answer.
    if (when && !when.is.includes(String(said.get(when.question)?.value))) continue
    const name = boxOfQuestion(id)
    // What there is to pick from is drawn by `Choices`; the rest is one box to write in. No database keeps a NUL.
    const sent = isPicked(answer) ? chosenIn(form, name) : form.getAll(name).filter((value) => typeof value === 'string')
    const given = sent.map((value) => value.replaceAll('\0', '').trim().slice(0, LONGEST[answer]))
    const picks = (options ?? []).filter((option) => given.includes(option.id)).map((option) => option.id)
    const value =
      answer === 'several' ? picks : answer === 'one' ? picks[0] : answer === 'yes-no' ? given.find((one) => one === 'yes' || one === 'no') : answer === 'agree' ? given.find((one) => one === 'yes') : given[0]
    if (value === undefined || value.length === 0) continue
    said.set(id, { id, asks, answer, value, ...(options ? { options } : {}) })
  }
  return [...said.values()]
}

/** By each question's name, as the documents are told them, and a page fills them in. */
export const valuesOf = (answered: readonly Answered[]): Values => Object.fromEntries(answered.map(({ id, value }) => [id, value]))

const theirs = (tenant: string, sub: string) => and(eq(answers.tenant, tenant), eq(answers.sub, sub))

export const findAnswers = async (tenant: string, sub: string): Promise<Answers | undefined> => {
  const [found] = await (await db()).select().from(answers).where(theirs(tenant, sub))
  return found
}

/** Keep what they answered: as handed in, or for them to go on with. */
export const keepAnswers = async (tenant: string, sub: string, answered: Answered[], { handedIn }: { handedIn: boolean }): Promise<void> => {
  const now = { answers: answered, handedInAt: handedIn ? new Date() : null, updatedAt: sql`now()` }
  await (await db())
    .insert(answers)
    .values({ tenant, sub, ...now })
    .onConflictDoUpdate({ target: [answers.tenant, answers.sub], set: now })
}

export const forgetAnswers = async (tenant: string, sub: string): Promise<void> => {
  await (await db()).delete(answers).where(theirs(tenant, sub))
}

/** Those who joined with an application that is still kept, the newest first. */
export const newcomers = async (tenant: string): Promise<Member[]> =>
  (
    await (await db())
      .select({ member: members })
      .from(answers)
      .innerJoin(members, and(eq(members.tenant, answers.tenant), eq(members.sub, answers.sub)))
      .where(and(eq(answers.tenant, tenant), isNotNull(answers.handedInAt)))
      .orderBy(desc(members.joinedAt))
      .limit(100)
  ).map(({ member }) => member)

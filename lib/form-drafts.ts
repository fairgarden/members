import { and, eq, sql } from 'drizzle-orm'
import { ANSWER_KINDS, DraftRefusedError, draftsOf, sendDraft, type AnswerKind, type Drafting, type FormPart, type FormQuestion, type PolicyDraft, type PolicyDraftList } from '@fairgarden/policy/drafting'
import { signingKey } from './client-keys.ts'
import { db } from './db.ts'
import type { ApplicationForm } from './policy.ts'
import { procedureUrl } from './policy-deliveries.ts'
import { formDrafts } from './schema.ts'
import type { Site } from './site.ts'

/**
 * Changing the organization's application where people see it. What it asks is
 * a policy, which procedure keeps, and the organization agrees to there. Whoever
 * looks after this service puts a change together here, which is theirs alone
 * until they send it; and procedure makes a draft of it in their name, once
 * they have let this service write drafts for them there. The contract is
 * `@fairgarden/policy`'s: see its `drafting.ts`.
 */

export const APPLICATION = 'membership.fairgarden.org/policies/application'

export type { AnswerKind, FormPart, FormQuestion, PolicyDraft, PolicyDraftList } from '@fairgarden/policy/drafting'
export { ANSWER_KINDS, DraftRefusedError } from '@fairgarden/policy/drafting'

/** As much of each as procedure takes. */
export const MOST = { heading: 120, words: 5000, asks: 600, help: 2000, option: 300, options: 60, parts: 200, message: 2000 } as const

/** As whom to ask procedure. Undefined where there is none: what is asked is then as this service was deployed with it. */
const draftingAt = async (site: Site, user: string): Promise<Drafting | undefined> => {
  const to = procedureUrl(site)
  return to ? { issuer: site.url, key: await signingKey(site.tenant), to, user } : undefined
}

/** What procedure has: whether they let this service write drafts, the form as it is, and any change of it underway. Undefined where there is no procedure, or it does not answer now. */
export const formAtProcedure = async (site: Site, user: string): Promise<PolicyDraftList | undefined> => {
  const drafting = await draftingAt(site, user)
  if (!drafting) return undefined
  try {
    return await draftsOf(drafting, APPLICATION)
  } catch (error) {
    console.error('[members] procedure could not be asked for the application', error)
    return undefined
  }
}

/** Send it, for whoever has to agree to it. Throws a `DraftRefusedError` where procedure says why not. */
export const sendForm = async (site: Site, user: string, { parts, draft, resourceVersion }: Pick<FormDraft, 'parts' | 'draft' | 'resourceVersion'>, message: string | null): Promise<PolicyDraft> => {
  const drafting = await draftingAt(site, user)
  if (!drafting) throw new DraftRefusedError(404, 'NotFound', 'There is no procedure to send it to.')
  return sendDraft(drafting, {
    metadata: { ...(draft ? { name: draft } : {}), ...(resourceVersion ? { resourceVersion } : {}) },
    spec: { standard: APPLICATION, form: parts, ...(message ? { message } : {}) },
  })
}

/*
 * What somebody is putting together.
 */

export type FormDraft = typeof formDrafts.$inferSelect

const theirs = (tenant: string, sub: string) => and(eq(formDrafts.tenant, tenant), eq(formDrafts.sub, sub))

export const findFormDraft = async (tenant: string, sub: string): Promise<FormDraft | undefined> => {
  const [found] = await (await db()).select().from(formDrafts).where(theirs(tenant, sub))
  return found
}

/** What a change made here goes on with: the one that is underway, or the form as it is, or what others ask where there is none. */
const startOf = ({ items: [underway], status }: Pick<PolicyDraftList, 'items' | 'status'>) =>
  underway
    ? { parts: underway.spec.form, draft: underway.metadata.name ?? null, resourceVersion: underway.metadata.resourceVersion ?? null }
    : { parts: status.inForce?.form ?? status.suggested?.form ?? [], draft: null, resourceVersion: status.inForce?.resourceVersion ?? null }

/** Whether what somebody started from is still what there is. */
export const isCurrent = ({ draft, resourceVersion }: Pick<FormDraft, 'draft' | 'resourceVersion'>, there: Pick<PolicyDraftList, 'items' | 'status'>): boolean => {
  const now = startOf(there)
  return draft === now.draft && resourceVersion === now.resourceVersion
}

/** Start changing it. */
export const startFormDraft = async (tenant: string, sub: string, there: Pick<PolicyDraftList, 'items' | 'status'>): Promise<void> => {
  await (await db()).insert(formDrafts).values({ tenant, sub, ...startOf(there) }).onConflictDoNothing()
}

/** Keep what they have, and have it go on from what there is now: somebody else changed that since. */
export const keepOverCurrent = async (tenant: string, sub: string, there: Pick<PolicyDraftList, 'items' | 'status'>): Promise<void> => {
  const { draft, resourceVersion } = startOf(there)
  await (await db()).update(formDrafts).set({ draft, resourceVersion }).where(theirs(tenant, sub))
}

/** Change it, as it was when they were shown it: a page left open says nothing of what is there now. Answers whether it was. */
export const changeFormDraft = async (tenant: string, sub: string, seen: number, change: (parts: FormPart[]) => FormPart[]): Promise<boolean> =>
  (await db()).transaction(async (tx) => {
    const [draft] = await tx.select().from(formDrafts).where(theirs(tenant, sub)).for('update')
    if (!draft || draft.updatedAt.getTime() !== seen) return false
    await tx
      .update(formDrafts)
      .set({ parts: tidied(change(draft.parts)).slice(0, MOST.parts), updatedAt: sql`greatest(now(), ${formDrafts.updatedAt} + interval '1 millisecond')` })
      .where(theirs(tenant, sub))
    return true
  })

/** They sent it, or thought better of it. */
export const dropFormDraft = async (tenant: string, sub: string): Promise<void> => {
  await (await db()).delete(formDrafts).where(theirs(tenant, sub))
}

/** What a question goes by: from its words, and by no name another has. Kept from then on, whatever its words become. */
export const nameFor = (words: string, taken: readonly string[]): string => {
  const said = words
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .split('-')
    .filter(Boolean)
    .slice(0, 8)
    .join('-')
    .slice(0, 50)
    .replace(/-$/, '')
  const name = /^[a-z]/.test(said) ? said : `question${said ? `-${said}` : ''}`
  for (let n = 1; ; n += 1) {
    const tried = n === 1 ? name : `${name}-${n}`
    if (!taken.includes(tried)) return tried
  }
}

export const questionsIn = (parts: readonly FormPart[]): FormQuestion[] => parts.flatMap((part) => ('question' in part ? [part.question] : []))

/** What somebody can have answered another question for it to be asked: yes or no, or one of a few. */
export const answersOf = ({ answer, options = [] }: FormQuestion): string[] => (answer === 'yes-no' ? ['yes', 'no'] : answer === 'one' ? options.flatMap(({ id }) => id ?? []) : [])

/** Only after one before it that still has such an answer: moved above it, or once that is gone, it is asked of everybody. */
const tidied = (parts: readonly FormPart[]): FormPart[] => {
  const before: FormQuestion[] = []
  return parts.map((part) => {
    if (!('question' in part)) return part
    const { when, ...question } = part.question
    const other = when && before.find(({ id }) => id === when.question)
    const is = other ? when.is.filter((answer) => answersOf(other).includes(answer)) : []
    const kept: FormQuestion = { ...question, ...(when && is.length > 0 ? { when: { question: when.question, is } } : {}) }
    before.push(kept)
    return { question: kept }
  })
}

/** Which answers there are a list to pick from for. */
export const isPicked = (answer: AnswerKind): boolean => answer === 'one' || answer === 'several'

export const moved = (parts: readonly FormPart[], index: number, by: -1 | 1): FormPart[] => {
  const [from, to] = [index, index + by]
  if (!parts[from] || !parts[to]) return [...parts]
  const next = [...parts]
  ;[next[from], next[to]] = [next[to], next[from]]
  return next
}

/** Put in its place among the others: after so many of them. */
export const putAt = (parts: readonly FormPart[], part: FormPart, after: number): FormPart[] => [...parts.slice(0, after), part, ...parts.slice(after)]

/*
 * One part of it, as somebody fills it in.
 */

export type PartKind = 'heading' | 'words' | 'question'
export const PART_KINDS = ['question', 'heading', 'words'] as const satisfies readonly PartKind[]

export const kindOf = (part: FormPart): PartKind => ('question' in part ? 'question' : 'heading' in part ? 'heading' : 'words')

/** What a question has yet to have before anybody can be asked it: something to pick from. */
export const isUnfinished = (part: FormPart): boolean => 'question' in part && isPicked(part.question.answer) && (part.question.options?.length ?? 0) < 2

/** Asked only of whoever answered another so, as one choice of a list: `yes` to `was-referred`. */
export const whenValue = ({ question, is }: NonNullable<FormQuestion['when']>): string => `${question}:${is.join(',')}`

const text = (form: FormData, name: string, most: number) => String(form.get(name) ?? '').replaceAll('\r\n', '\n').trim().slice(0, most)

/** What to pick from, one on each line. One that says what it did keeps its name, and so does one reworded in its place: whoever answered it before still did. */
const optionsIn = (lines: readonly string[], before: NonNullable<FormQuestion['options']>): NonNullable<FormQuestion['options']> => {
  const labels = [...new Set(lines)].slice(0, MOST.options)
  const same = labels.map((label) => before.find((option) => option.label === label)?.id)
  const taken = same.filter((id) => id !== undefined)
  return labels.map((label, index) => {
    const inPlace = labels.length === before.length ? before[index].id : undefined
    const id = same[index] ?? (inPlace && !taken.includes(inPlace) ? inPlace : nameFor(label, [...taken, ...before.flatMap((option) => option.id ?? [])]))
    if (!same[index]) taken.push(id)
    return { id, label }
  })
}

/** What somebody filled in about one part. Undefined where they said nothing: there is no such part. `among` is the rest of them. */
export const partIn = (form: FormData, kind: PartKind, { before, among }: { before?: FormPart; among: readonly FormPart[] }): FormPart | undefined => {
  if (kind === 'heading') {
    const heading = text(form, 'heading', MOST.heading).replace(/\s+/g, ' ')
    return heading ? { heading } : undefined
  }
  if (kind === 'words') {
    const words = text(form, 'words', MOST.words)
    return words ? { words } : undefined
  }
  const asks = text(form, 'asks', MOST.asks).replace(/\s+/g, ' ')
  if (!asks) return undefined
  const was = before && 'question' in before ? before.question : undefined
  const said = String(form.get('answer'))
  const answer = ANSWER_KINDS.find((one) => one === said) ?? was?.answer ?? 'line'
  const help = text(form, 'help', MOST.help)
  const lines = String(form.get('options') ?? '').split('\n').map((line) => line.replace(/^\s*[-*•]\s+/, '').replace(/\s+/g, ' ').trim().slice(0, MOST.option)).filter(Boolean)
  const others = questionsIn(among)
  const when = others.flatMap((other) => [...answersOf(other).map((one) => ({ question: other.id!, is: [one] })), ...(was?.when && was.when.question === other.id ? [was.when] : [])]).find((one) => whenValue(one) === form.get('when'))
  return {
    question: {
      id: was?.id ?? nameFor(asks, others.flatMap(({ id }) => id ?? [])),
      asks,
      answer,
      // Agreeing to something that need not be agreed to says nothing.
      required: answer === 'agree' || form.get('required') === 'yes',
      ...(help ? { help } : {}),
      ...(isPicked(answer) ? { options: optionsIn(lines, was?.options ?? []) } : {}),
      ...(when ? { when } : {}),
    },
  }
}

/** It as it is asked of somebody, where every question has its name: see `applicationForm`. Undefined where it asks nothing yet. */
export const asAsked = (parts: readonly FormPart[]): ApplicationForm | undefined => {
  const named = parts.flatMap((part): ApplicationForm['parts'] => {
    if (!('question' in part)) return [part]
    const { id, options, ...question } = part.question
    return id ? [{ question: { ...question, id, ...(options ? { options: options.flatMap((option) => (option.id ? [{ id: option.id, label: option.label }] : [])) } : {}) } }] : []
  })
  const questions = named.flatMap((part) => ('question' in part ? [part.question] : []))
  return questions.length > 0 ? { parts: named, questions } : undefined
}

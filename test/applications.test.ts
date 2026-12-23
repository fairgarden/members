import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { FormPart, PolicyDraftList } from '@fairgarden/policy/drafting'
import { useDatabase } from './helpers/database'
import { hasOpa, organization } from './helpers/organization'

/** The organization's application: filled in by whoever wants to join, and changed by whoever looks after it. */

const TENANT = 'one.test'
const session = (sub: string) => ({ tenant: TENANT, sub, email: `${sub}@example.com`, emailVerified: true, name: sub, idToken: '' })

const filled = (values: Record<string, string | string[]>) => {
  const form = new FormData()
  for (const [name, value] of Object.entries(values)) for (const one of [value].flat()) form.append(name, one)
  return form
}

const load = async (env: Record<string, string>) => {
  vi.resetModules()
  for (const key of Object.keys(process.env)) if (key.startsWith('FG_POLICY_')) delete process.env[key]
  Object.assign(process.env, { FG_MEMBERS_ID_URL: 'https://{tenant}/id' }, env)
  const [admission, answers, members, policy, { resolveSite }] = await Promise.all([
    import('@fairgarden/members/lib/admission'),
    import('@fairgarden/members/lib/answers'),
    import('@fairgarden/members/lib/members'),
    import('@fairgarden/members/lib/policy'),
    import('@fairgarden/members/lib/site'),
  ])
  return { ...admission, ...answers, ...members, ...policy, site: resolveSite(`host~${TENANT}`, new Headers({ host: TENANT }))! }
}

// eslint-disable-next-line react-hooks/rules-of-hooks -- no hook of React’s
const database = useDatabase()

describe('an application', () => {
  describe.skipIf(!hasOpa)('where the documents have one', () => {
    let env: Record<string, string>
    beforeAll(() => {
      env = organization()
    })

    it('is asked as they say, from its top to its foot', async () => {
      const { applicationForm, site } = await load(env)
      const form = await applicationForm(site)
      if (!form || form === 'unavailable') throw new Error('There is no form.')
      expect(form.parts.map((part) => ('question' in part ? part.question.id : Object.keys(part)[0]))).toEqual(['words', 'heading', 'phone', 'was-referred', 'who-referred', 'why-join', 'most-interested', 'skills', 'heading', 'comes-to-meetings'])
      expect(form.questions[2]).toEqual({ id: 'who-referred', asks: 'Who was it?', answer: 'line', required: false, when: { question: 'was-referred', is: ['yes'] } })
    })

    it('comes before asking to join, is kept half done, and is what somebody goes by who looks them over', async () => {
      const { standingOf, applicantOf, lastApplicationForm, applyToJoin, answersIn, valuesOf, keepAnswers, unansweredIn, findApplication, admitMember, withdrawApplication, findAnswers, newcomers, forgetAnswers, site } = await load(env)
      expect(await standingOf(site, session('a1'), 'Join', undefined)).toMatchObject({ toFill: true, canAsk: false, allowed: false })
      const { questions } = lastApplicationForm(site)!

      const half = answersIn(filled({ 'answer.was-referred': 'no', 'answer.who-referred': 'Left from before', 'answer.why-join': '  To grow food  ', 'answer.most-interested': 'swimming', 'answer.phone': ' ' }), questions)
      // Only what was asked of them, and what there was to pick.
      expect(valuesOf(half)).toEqual({ 'was-referred': 'no', 'why-join': 'To grow food' })
      expect([...(await unansweredIn(site, valuesOf(half)))!].sort()).toEqual(['comes-to-meetings', 'most-interested'])
      await keepAnswers(TENANT, 'a1', half, { handedIn: false })
      expect(await standingOf(site, session('a1'), 'Join', undefined)).toMatchObject({ toFill: true, answered: { answers: half } })

      const whole = answersIn(filled({ 'answer.was-referred': 'yes', 'answer.who-referred': 'Ana', 'answer.why-join': 'To grow food', 'answer.most-interested': 'gardening', 'answer.skills': ['grant-writing', 'office-work'], 'answer.comes-to-meetings': 'yes' }), questions)
      expect(await unansweredIn(site, valuesOf(whole))).toEqual([])
      expect(whole.find(({ id }) => id === 'skills')).toMatchObject({ asks: 'What else are you good at?', value: ['office-work', 'grant-writing'], options: [{ label: 'Office work' }, { label: 'The accounts' }, { label: 'Writing for grants' }] })
      await keepAnswers(TENANT, 'a1', whole, { handedIn: true })
      expect(await standingOf(site, session('a1'), 'Join', undefined)).toMatchObject({ toFill: false, canAsk: true })

      await applyToJoin(TENANT, { sub: 'a1', email: 'a1@example.com', name: 'A' })
      const applicant = await applicantOf(site, (await findApplication(TENANT, 'a1'))!, 'Preview')
      expect(applicant).toMatchObject({ known: ['form-completed'], answers: whole, changing: false })
      // Changed, and handed in without something it needs: what they stood by before is not what anybody goes by.
      await keepAnswers(TENANT, 'a1', half, { handedIn: false })
      expect(await applicantOf(site, (await findApplication(TENANT, 'a1'))!, 'Preview')).toMatchObject({ known: [], changing: true })
      await keepAnswers(TENANT, 'a1', whole, { handedIn: true })
      expect(await newcomers(TENANT)).toEqual([])
      await admitMember(TENANT, { sub: 'a1', email: 'a1@example.com', name: 'A', status: 'active' })
      expect((await newcomers(TENANT)).map(({ sub }) => sub)).toEqual(['a1'])
      await forgetAnswers(TENANT, 'a1')
      expect(await newcomers(TENANT)).toEqual([])

      // Taking the request back takes the answers with it.
      await keepAnswers(TENANT, 'a2', whole, { handedIn: true })
      await withdrawApplication(TENANT, 'a2')
      expect(await findAnswers(TENANT, 'a2')).toBeUndefined()
    })

    it('has nothing of what anybody answered in what is recorded of decisions', async () => {
      const { rows } = await database.pool.query("select * from members_policy_decisions where path like '%application%' or input::text like '%grow food%'")
      expect(rows).toEqual([])
    })
  })

  it('lets nobody in where it cannot be told what they are asked, and what they wrote is in no record of that', async () => {
    const said = vi.spyOn(console, 'error').mockImplementation(() => {})
    const lines = vi.spyOn(process.stdout, 'write').mockImplementation(() => true)
    try {
      const { standingOf, applicationForm, unansweredIn, site } = await load({ FG_POLICY_BUNDLE: '/nowhere/policies.tar.gz', FG_POLICY_ALLOW_UNSIGNED: 'true', FG_MEMBERS_POLICY_LOG_STDOUT: 'true' })
      expect(await applicationForm(site)).toBe('unavailable')
      const standing = await standingOf(site, session('c1'), 'Join', undefined)
      expect(standing).toMatchObject({ allowed: false, canAsk: false, toFill: false })
      expect(standing.admission).toBeUndefined()
      expect(await unansweredIn(site, { 'why-join': 'To grow kale' })).toBeUndefined()
      const written = lines.mock.calls.map(([line]) => String(line)).join('')
      expect(written).toContain('membership/policies/application')
      expect(written).not.toContain('kale')
    } finally {
      lines.mockRestore()
      said.mockRestore()
      delete process.env.FG_MEMBERS_POLICY_LOG_STDOUT
    }
    const { rows } = await database.pool.query("select erased from members_policy_decisions where path like '%application%' and error is not null")
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every(({ erased }) => erased.includes('/input/facts'))).toBe(true)
    expect((await database.pool.query("select * from members_policy_decisions where input::text like '%kale%' or error like '%kale%'")).rows).toEqual([])
  })

  it('can be turned down, asked again, and taken back while somebody is letting them in', async () => {
    const { applyToJoin, declineApplication, confirmFacts, findApplication, applicationsOf, countApplications, admitMember, findMember, withdrawApplication, keepAnswers, findAnswers, standingOf, NoLongerAskingError, site } = await load({ FG_POLICY_BUNDLE: 'none' })
    await database.pool.query('delete from members_applications')
    const asking = { sub: 'd1', email: 'd1@example.com', name: 'D' }
    await applyToJoin(TENANT, asking)
    await keepAnswers(TENANT, 'd1', [{ id: 'why', asks: 'Why?', answer: 'line', value: 'Peas' }], { handedIn: true })
    await confirmFacts(TENANT, 'd1', 'ana', { 'came-to-a-meeting': true })
    expect(await declineApplication('two.test', 'd1')).toBe(false)
    expect(await declineApplication(TENANT, 'd1')).toBe(true)
    expect(await declineApplication(TENANT, 'd1')).toBe(false)
    expect([await countApplications(TENANT), await applicationsOf(TENANT)]).toEqual([0, []])
    // Nobody confirms anything of them now, and what they wrote is theirs to go over.
    expect(await confirmFacts(TENANT, 'd1', 'ana', { 'came-to-a-meeting': true })).toBeUndefined()
    expect(await findAnswers(TENANT, 'd1')).toMatchObject({ handedInAt: null, answers: [{ value: 'Peas' }] })
    const standing = await standingOf(site, session('d1'), 'Preview', undefined)
    expect(standing.turnedDownAt).toBeInstanceOf(Date)
    expect(standing.application).toBeUndefined()
    await expect(admitMember(TENANT, { ...asking, status: 'active' }, { asked: true })).rejects.toThrow(NoLongerAskingError)

    await applyToJoin(TENANT, asking)
    expect(await findApplication(TENANT, 'd1')).toMatchObject({ declinedAt: null, confirmed: {} })
    expect(await countApplications(TENANT)).toBe(1)
    await withdrawApplication(TENANT, 'd1')
    await expect(admitMember(TENANT, { ...asking, status: 'active' }, { asked: true })).rejects.toThrow(NoLongerAskingError)
    expect(await findMember(TENANT, 'd1')).toBeUndefined()
  })

  it('is nothing to fill in where the documents have none', async () => {
    const { standingOf, applicationForm, site } = await load({ FG_POLICY_BUNDLE: 'none' })
    expect(await applicationForm(site)).toBeUndefined()
    expect(await standingOf(site, session('b1'), 'Join', undefined)).toMatchObject({ toFill: false, allowed: true })
  })
})

describe('a change to it', () => {
  const words: FormPart = { words: 'Thank you.' }
  const referred: FormPart = { question: { id: 'was-referred', asks: 'Did somebody tell you?', answer: 'yes-no', required: true } }
  const who: FormPart = { question: { id: 'who', asks: 'Who?', answer: 'line', required: false, when: { question: 'was-referred', is: ['yes'] } } }
  const there = (over: Partial<PolicyDraftList['status']> = {}, items: PolicyDraftList['items'] = []): Pick<PolicyDraftList, 'items' | 'status'> => ({ items, status: { granted: true, grantUrl: 'https://one.test/apps/members', ...over } })

  it('is put together one part at a time, by whoever has the page as it is', async () => {
    const { startFormDraft, findFormDraft, changeFormDraft, moved, isCurrent, keepOverCurrent, dropFormDraft } = await import('@fairgarden/members/lib/form-drafts')
    await startFormDraft(TENANT, 'ana', there({ inForce: { form: [words, referred, who], resourceVersion: 'v1', url: '' } }))
    const first = (await findFormDraft(TENANT, 'ana'))!
    expect(first).toMatchObject({ parts: [words, referred, who], draft: null, resourceVersion: 'v1' })
    // Pressed twice, it was started once.
    await startFormDraft(TENANT, 'ana', there({ inForce: { form: [], resourceVersion: 'v2', url: '' } }))
    expect(await findFormDraft(TENANT, 'ana')).toEqual(first)

    // Over the question it follows, it follows nothing, and is asked of everybody.
    expect(await changeFormDraft(TENANT, 'ana', first.updatedAt.getTime(), (parts) => moved(parts, 2, -1))).toBe(true)
    const { parts, updatedAt } = (await findFormDraft(TENANT, 'ana'))!
    expect(parts).toEqual([words, { question: { id: 'who', asks: 'Who?', answer: 'line', required: false } }, referred])
    expect(updatedAt.getTime()).toBeGreaterThan(first.updatedAt.getTime())
    // A page from before that changes nothing.
    expect(await changeFormDraft(TENANT, 'ana', first.updatedAt.getTime(), () => [])).toBe(false)
    expect(await findFormDraft(TENANT, 'ben')).toBeUndefined()

    // Somebody else had a change of it approved meanwhile.
    const later = there({ inForce: { form: [words], resourceVersion: 'v2', url: '' } })
    expect(isCurrent((await findFormDraft(TENANT, 'ana'))!, later)).toBe(false)
    await keepOverCurrent(TENANT, 'ana', later)
    const kept = (await findFormDraft(TENANT, 'ana'))!
    expect(kept.parts).toEqual(parts)
    expect(isCurrent(kept, later)).toBe(true)
    await dropFormDraft(TENANT, 'ana')
    expect(await findFormDraft(TENANT, 'ana')).toBeUndefined()
  })

  it('starts from what others ask where there is none, and from the draft that is underway where there is one', async () => {
    const { startFormDraft, findFormDraft, dropFormDraft } = await import('@fairgarden/members/lib/form-drafts')
    await startFormDraft(TENANT, 'cy', there({ suggested: { form: [words] } }))
    expect(await findFormDraft(TENANT, 'cy')).toMatchObject({ parts: [words], draft: null, resourceVersion: null })
    await dropFormDraft(TENANT, 'cy')
    await startFormDraft(TENANT, 'cy', there({ inForce: { form: [words], resourceVersion: 'v1', url: '' } }, [{ apiVersion: 'policy.fairgarden.org/v1alpha1', kind: 'PolicyDraft', metadata: { name: 'd1', resourceVersion: 'v7' }, spec: { standard: '', form: [referred] } }]))
    expect(await findFormDraft(TENANT, 'cy')).toMatchObject({ parts: [referred], draft: 'd1', resourceVersion: 'v7' })
  })

  it('reads a part as it was filled in, and keeps what a question and its answers go by', async () => {
    const { partIn, isUnfinished, nameFor } = await import('@fairgarden/members/lib/form-drafts')
    expect(partIn(filled({ heading: '  About   you ' }), 'heading', { among: [] })).toEqual({ heading: 'About you' })
    expect(partIn(filled({ words: 'One.\r\n\r\nTwo.' }), 'words', { among: [] })).toEqual({ words: 'One.\n\nTwo.' })
    expect(partIn(filled({ asks: ' ' }), 'question', { among: [] })).toBeUndefined()

    const added = partIn(filled({ asks: 'What would you like to do?', answer: 'several', options: '- Dig\nPlant\n\nPlant', required: 'yes', when: 'was-referred:yes' }), 'question', { among: [words, referred] })!
    expect(added).toEqual({
      question: { id: 'what-would-you-like-to-do', asks: 'What would you like to do?', answer: 'several', required: true, options: [{ id: 'dig', label: 'Dig' }, { id: 'plant', label: 'Plant' }], when: { question: 'was-referred', is: ['yes'] } },
    })
    // Reworded, moved about, and one more: each is still the one it was.
    const reworded = partIn(filled({ asks: 'What can you do?', answer: 'several', options: 'Plant\nDig\nWater', when: 'elsewhere:yes' }), 'question', { before: added, among: [referred] })!
    expect(reworded).toEqual({ question: { id: 'what-would-you-like-to-do', asks: 'What can you do?', answer: 'several', required: false, options: [{ id: 'plant', label: 'Plant' }, { id: 'dig', label: 'Dig' }, { id: 'water', label: 'Water' }] } })
    expect(partIn(filled({ asks: 'What can you do?', answer: 'several', options: 'Plant things\nDig' }), 'question', { before: added, among: [] })).toMatchObject({ question: { options: [{ id: 'plant-things' }, { id: 'dig' }] } })
    expect(partIn(filled({ asks: 'What can you do?', answer: 'several', options: 'Dig holes\nPlant' }), 'question', { before: added, among: [] })).toMatchObject({ question: { options: [{ id: 'dig' }, { id: 'plant' }] } })
    expect(isUnfinished(partIn(filled({ asks: 'Which?', answer: 'one', options: 'Only this' }), 'question', { among: [] })!)).toBe(true)
    expect(partIn(filled({ asks: 'I agree.', answer: 'agree' }), 'question', { among: [] })).toEqual({ question: { id: 'i-agree', asks: 'I agree.', answer: 'agree', required: true } })

    expect(nameFor('¿Qué le gustaría hacer?', [])).toBe('que-le-gustaria-hacer')
    expect(nameFor('您想做什么？', ['question'])).toBe('question-2')
    expect(nameFor('3 things you like', [])).toBe('question-3-things-you-like')
  })
})

import { cpSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { eq } from 'drizzle-orm'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AskedFact } from '@fairgarden/policy'
import { sharesOf, shareIn, type Asking, type ShareAsk } from '@fairgarden/members/lib/shares'
import { ROOT, useDatabase } from './helpers/database'
import { hasOpa, organization } from './helpers/organization'

const TENANT = 'one.test'

/** The policy as the modules it is loaded with have it, going by some documents. */
const load = async (env: Record<string, string> = {}) => {
  vi.resetModules()
  for (const key of Object.keys(process.env)) if (key.startsWith('FG_POLICY_')) delete process.env[key]
  Object.assign(process.env, env.FG_POLICY_BUNDLE ? {} : { FG_POLICY_BUNDLE: 'none' }, env)
  process.env.FG_MEMBERS_ID_URL ??= 'https://{tenant}/id'
  const { resolveSite } = await import('@fairgarden/members/lib/site')
  const { decideShare } = await import('@fairgarden/members/lib/policy')
  const site = resolveSite(`host~${TENANT}`, new Headers({ host: TENANT }))!
  return (of: 'year' | 'month', open: number, work: number) => decideShare(site, of, { open: open * 60, work: work * 60 })
}
const recorded = async () => {
  const { db } = await import('@fairgarden/members/lib/db')
  const { policyDecisions } = await import('@fairgarden/members/lib/schema')
  return (await db()).select().from(policyDecisions).where(eq(policyDecisions.tenant, TENANT))
}

/** The garden's documents, with those that ask for hours, as the browser tests have them. */
const asking = (change?: (documents: string) => void, parent?: (documents: string) => void) =>
  organization((documents) => {
    cpSync(path.join(ROOT, 'e2e/documents'), documents, { recursive: true })
    change?.(documents)
  }, parent)
/** Those as they are, built once for every test that goes by them. */
let garden: ReturnType<typeof asking> | undefined
const theGardens = () => (garden ??= asking())
/** A parent organization that says what a garden gives it each year, for all that follow it: 500 hours. */
const landTrust = (parent: string) => {
  writeFileSync(path.join(parent, '.manifest'), JSON.stringify({ metadata: { organization: 'Example Land Trust' }, roots: ['handbook/land-trust'] }))
  mkdirSync(path.join(parent, 'what-a-garden-gives'))
  writeFileSync(
    path.join(parent, 'what-a-garden-gives/what-a-garden-gives.rego'),
    `# METADATA
# title: What a garden gives
# custom:
#   policy:
#     facts:
#       - {id: work-hours, type: number, label: their hours, unit: hours}
#     requirements:
#       - {id: garden, condition: {match: all, tests: [{fact: work-hours, compare: at-least, to: {number: 500}}]}, reason: Each garden gives 500 hours a year.}
package handbook["land-trust"].policies["what-a-garden-gives"]

import rego.v1

# METADATA
# title: What a garden gives
# entrypoint: true
# custom:
#   kind: permission
#   standard: membership.fairgarden.org/policies/contribution
#   binds_followers: true
decision := {"allow": count(reasons) == 0, "reasons": reasons, "missing": []}

reasons["garden"] := "Each garden gives 500 hours a year." if input.facts["work-hours"] < 500
`
  )
}

// Each set of documents is built by the opa CLI: under a second, or ten where the machine is busy with others.
describe("a member's share, by the organization's documents", { timeout: 60_000 }, () => {
  useDatabase()
  afterEach(() => vi.restoreAllMocks())

  it('is nothing where they ask for none', async () => {
    const share = await load()
    expect([await share('year', 0, 0), await share('month', 0, 0)]).toEqual([[], []])
  })

  it.runIf(hasOpa)('is each thing they ask, in their words: done or left, by how much, and what is not kept here never as undone', async () => {
    const share = await load(theGardens())
    const open = { id: 'open-hours', words: 'Each member keeps the garden open 5 hours a year.', unkept: [] }
    const work = { id: 'work-hours', words: 'Each member gives 10 hours a year of other work.', unkept: [] }
    const committee = { id: 'committee', words: 'Each member is on a committee.', state: 'unkept', unkept: ['they are on a committee'] }
    // Hours do, and so does something that is not known: neither done nor left until there are enough of them.
    const spare = { id: 'spare', words: 'Each member gives 20 hours of other work, unless they are on a committee.', unkept: ['they are on a committee'] }
    expect(await share('year', 1.5, 12)).toEqual([{ ...open, state: 'left', hours: { minutes: 90, needed: 300 } }, { ...work, state: 'met', hours: { minutes: 720, needed: 600 } }, committee, { ...spare, state: 'depends', hours: { minutes: 720, needed: 1200 } }])
    expect((await share('year', 5, 0))?.map(({ state }) => state)).toEqual(['met', 'left', 'unkept', 'depends'])
    expect([shareIn(await share('year', 5, 10)), shareIn(await share('year', 5, 20)), shareIn(await share('year', 5, 0))]).toEqual([undefined, 'met', 'left'])
    // Whose they are is told nobody, and that they were asked about is written nowhere.
    expect(await recorded()).toEqual([])
  })

  it.runIf(hasOpa)('is what their own organization asks, and nothing of what that gives a parent organization', async () => {
    const own = [await (await load(theGardens()))('year', 0, 10), await (await load(theGardens()))('month', 0, 1)]
    const under = await load(asking(undefined, landTrust))
    expect([await under('year', 0, 10), await under('month', 0, 1)]).toEqual(own)
    expect(JSON.stringify(own)).toContain('Each member gives 10 hours a year of other work.')
    // Nothing at all where the parent alone asks for any.
    const alone = await load(organization(undefined, landTrust))
    expect([await alone('year', 0, 10), await alone('year', 0, 600)]).toEqual([[], []])
    expect(shareIn(await alone('year', 0, 0))).toBeUndefined()
  })

  it.runIf(hasOpa)('is not left to do where that turns on something not known here', async () => {
    const share = await load(theGardens())
    const work = { id: 'work', words: 'In the season, each member gives 2 hours a month of other work.', unkept: ['it is the season'] }
    expect(await share('month', 0, 1)).toEqual([{ ...work, state: 'depends', hours: { minutes: 60, needed: 120 } }])
    // Done either way.
    expect(await share('month', 0, 2)).toEqual([{ ...work, state: 'met', hours: { minutes: 120, needed: 120 } }])
  })

  /** The garden's documents, with a rule of its own in place of a member's share. */
  const ruled = (body: string, { facts = [], requirements = [] }: { facts?: string[]; requirements?: string[] } = {}) => {
    const lists = (named: string, of: string[]) => (of.length > 0 ? `#     ${named}:\n${of.map((one) => `#       - ${one}\n`).join('')}` : '')
    const metadata = facts.length > 0 ? `# METADATA\n# title: A share\n# custom:\n#   policy:\n${lists('facts', facts)}${lists('requirements', requirements)}` : ''
    return asking((documents) =>
      writeFileSync(
        path.join(documents, 'a-members-share/a-members-share.rego'),
        `${metadata}package handbook["maple-street-community-garden"].policies["a-members-share"]\n\nimport rego.v1\n\n# METADATA\n# title: A share\n# entrypoint: true\n# custom:\n#   kind: permission\n#   standard: membership.fairgarden.org/policies/contribution\n${body}\n`
      )
    )
  }
  const DECISION = 'decision := {"allow": count(reasons) == 0, "reasons": reasons, "missing": []}\n\n'
  const WORK = '{id: work-hours, type: number, label: their hours, unit: hours}'
  const works = (hours: number) => `{id: work, condition: {match: all, tests: [{fact: work-hours, compare: at-least, to: {number: ${hours}}}]}, reason: Each member helps.}`

  it.runIf(hasOpa)('says what a rule written by hand says', async () => {
    const share = await load(ruled(`${DECISION}reasons["enough"] := "Each member helps." if input.facts["work-hours"] < 1`))
    expect(await share('year', 0, 0)).toEqual([{ id: 'enough', words: 'Each member helps.', state: 'left', unkept: [] }])
    // It says nothing once it is done, and so that is known by asking.
    const done = { id: '', words: null, state: 'met', unkept: [] }
    expect(await share('year', 0, 1)).toEqual([done])
    expect(shareIn([done as ShareAsk])).toBe('met')
  })

  it.runIf(hasOpa)('is unknown where a rule can’t be decided, and how long they worked is not in what is kept of that', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken = await load(ruled('decision := {"allow": true} if input.facts["work-hours"] < 100\n\ndecision := {"allow": false} if input.facts["work-hours"] < 100'))
    expect(await broken('year', 0, 41.5)).toBeUndefined()
    expect(JSON.stringify(await recorded())).not.toContain('41.5')
  })

  it.runIf(hasOpa)('is not kept here, and never still to do, where no number of hours would change it', async () => {
    const committee = 'reasons["committee"] := "Each member is on a committee." if not input.facts["on-a-committee"]'
    const unkept = { id: 'committee', words: 'Each member is on a committee.', state: 'unkept', unkept: [] }
    expect(await (await load(ruled(`${DECISION}${committee}`)))('year', 200, 0)).toEqual([unkept])
    const beside = await load(ruled(`${DECISION}reasons["work"] := "Each member helps." if input.facts["work-hours"] < 10\n\n${committee}`, { facts: [WORK, '{id: on-a-committee, type: yes-no, label: on a committee}'], requirements: [works(10)] }))
    expect((await beside('year', 0, 200))?.map(({ id, state }) => [id, state])).toEqual([
      ['work', 'met'],
      ['committee', 'unkept'],
    ])
  })

  it.runIf(hasOpa)('is not done where the documents say no without a word, which is said', async () => {
    const bare = 'default decision := {"allow": false}\n\ndecision := {"allow": true} if input.facts["work-hours"] >= 25'
    const silent = { id: '', words: null, state: 'left', unkept: [] }
    const byHand = await load(ruled(bare))
    expect([await byHand('year', 0, 0), await byHand('year', 0, 25)]).toEqual([[silent], [{ ...silent, state: 'met' }]])
    const share = await load(ruled(bare, { facts: [WORK], requirements: [works(25)] }))
    expect(await share('year', 0, 0)).toEqual([{ id: 'work', words: 'Each member helps.', state: 'unsaid', unkept: [] }, silent])
    expect(await share('year', 0, 25)).toMatchObject([{ id: 'work', state: 'met' }])
  })

  it.runIf(hasOpa)('is not theirs to do here where the documents say no whatever they do', async () => {
    const unkept = { id: '', words: null, state: 'unkept', unkept: [] }
    // Where no number of hours gets a yes.
    expect(await (await load(ruled('decision := {"allow": false}')))('year', 0, 0)).toEqual([unkept])
    // Nor what they would have to be told first, and do not say how to ask for.
    expect(await (await load(ruled('decision := {"allow": false, "reasons": {}, "missing": ["shoe-size"]}')))('year', 0, 0)).toEqual([unkept])
  })

  it.runIf(hasOpa)('is done only where that is so for every choice, and of as many things as there are', async () => {
    const teams = '{id: team, type: choice, label: their team, choices: [{id: gate, label: Gate}, {id: compost, label: Compost}, {id: hens, label: Hens}]}'
    const choice = await load(
      ruled(`${DECISION}reasons["work"] := "The compost team gives 10." if {\n\tinput.facts["work-hours"] < 10\n\tinput.facts.team == "compost"\n}`, {
        facts: [WORK, teams],
        requirements: ['{id: work, condition: {match: any, tests: [{fact: work-hours, compare: at-least, to: {number: 10}}, {fact: team, is: gate}]}, reason: The compost team gives 10.}'],
      })
    )
    expect(await choice('year', 0, 0)).toEqual([{ id: 'work', words: 'The compost team gives 10.', state: 'depends', unkept: ['their team'], hours: { minutes: 0, needed: 600 } }])
    expect((await choice('year', 0, 10))?.[0].state).toBe('met')

    const many = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
    const last = await load(
      ruled(`${DECISION}reasons["work"] := "Ten, if so." if {\n\tinput.facts["work-hours"] < 10\n\tinput.facts.g\n}`, {
        facts: [WORK, ...many.map((id) => `{id: ${id}, type: yes-no, label: ${id}}`)],
        requirements: [`{id: work, condition: {match: any, tests: [{fact: work-hours, compare: at-least, to: {number: 10}}, ${many.map((id) => `{fact: ${id}, is: false}`).join(', ')}]}, reason: "Ten, if so."}`],
      })
    )
    expect((await last('year', 0, 0))?.[0].state).toBe('depends')
  })
})

/** The same random numbers each time, from a seed: mulberry32. */
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
  return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296
}

describe('how hours stand, over many documents', () => {
  type Told = Record<string, boolean | number | string>
  const FACTS: AskedFact[] = [
    { id: 'open', type: 'number', label: 'open' },
    { id: 'work', type: 'number', label: 'work' },
    { id: 'committee', type: 'yes-no', label: 'committee' },
    { id: 'season', type: 'yes-no', label: 'season' },
    { id: 'team', type: 'choice', label: 'team', choices: ['gate', 'compost', 'hens'].map((id) => ({ id, label: id })) },
    { id: 'meetings', type: 'number', label: 'meetings' },
  ]
  const ANSWERS: Told[string][][] = [[false, true], [false, true], ['gate', 'compost', 'hens'], [0, 1, 2, 3, 4, 7, 12, 10_000]]
  /** Everything that is not known here, every way it could be. */
  const worlds = ANSWERS.reduce<Told[]>((all, answers, index) => all.flatMap((one) => answers.map((answer) => ({ ...one, [FACTS[index + 2].id]: answer }))), [{}])

  /** Whether any number of hours changes something, in some world. */
  const isChanged = (passes: (told: Told) => boolean) => worlds.some((world) => new Set([0, 10_000].flatMap((open) => [0, 10_000].map((work) => passes({ ...world, open, work })))).size > 1)

  /** More hours, up to plenty. */
  const LESS = [0, 1, 3, 10, 10_000]
  /** How many hours of the one kind it goes by get something out of the way, in each world where there have to be some. */
  const amountsFor = ({ facts, passes }: { facts: string[]; passes: (told: Told) => boolean }) => {
    const kind = facts.find((id) => id === 'open' || id === 'work')!
    return worlds.flatMap((world) => {
      const at = (many: number) => passes({ ...world, open: 0, work: 0, [kind]: many })
      const fewest = [0, 1, 3, 10].find(at)
      return fewest === undefined || fewest === 0 || !at(10_000) ? [] : [fewest]
    })
  }

  /** Documents that ask for up to three things, each by some of the facts. */
  const documents = (next: () => number) => {
    const pick = <T,>(of: readonly T[]): T => of[Math.floor(next() * of.length)]
    // Now and then with nothing among them that can't be tried every way.
    const facts = next() < 0.5 ? FACTS : FACTS.filter(({ id }) => id !== 'meetings')
    const atom = () => {
      const { id, type } = pick(facts)
      // Between two and three meetings, say. Of hours, at least so many, or now and then no more than so many.
      const isMost = type === 'number' && next() < (id === 'meetings' ? 0.5 : 0.1)
      const [least, most] = isMost && id !== 'meetings' ? [0, pick([4, 11])] : [pick([1, 3, 10]), isMost ? pick([4, 10]) : Infinity]
      const is = type === 'yes-no' ? next() < 0.5 : pick(['gate', 'compost', 'hens'])
      return { id, holds: (told: Told) => (type === 'number' ? Number(told[id]) >= least && Number(told[id]) < most : told[id] === is) }
    }
    const things = Array.from({ length: 1 + Math.floor(next() * 3) }, (_, index) => {
      const atoms = Array.from({ length: 1 + Math.floor(next() * 4) }, () => ({ ...atom(), isAnd: next() < 0.5 }))
      return { id: `thing-${index}`, facts: [...new Set(atoms.map(({ id }) => id))], isSaid: next() < 0.8, passes: (told: Told) => atoms.reduce((so, { holds, isAnd }, nth) => (nth === 0 ? holds(told) : isAnd ? so && holds(told) : so || holds(told)), false) }
    })
    // All of what is in the way at once; or the first of it, whichever that is; or the first of some, and one by itself; or not a word.
    const how = pick(['all', 'all', 'first', 'first', 'mixed', 'bare'])
    const order = things.map((one) => ({ one, at: next() })).sort((one, other) => one.at - other.at).map(({ one }) => one)
    const answer = (told: Told) => {
      const left = order.filter(({ passes }) => !passes(told))
      const [alone, chain] = [left.filter((one) => one === order.at(-1)), left.filter((one) => one !== order.at(-1))]
      const said = { all: left, first: left.slice(0, 1), mixed: [...chain.slice(0, 1), ...alone], bare: [] }[how]!
      return { allow: left.length === 0, reasons: Object.fromEntries(said.map(({ id }) => [id, `${id}, in words`])) }
    }
    const asking: Asking = {
      names: { open: 'open', work: 'work' },
      facts,
      // Some are written by hand, and say nothing of what they go by.
      requirements: things.filter(({ isSaid }) => isSaid).map(({ id, facts }) => ({ id, facts, reason: `${id}, in words` })),
      decide: async (told) => answer(told),
      found: new Map(),
    }
    return { things, answer, asking }
  }

  it('are done, or left, only where that is so whatever is not known; and in the table for everybody as on each page', async () => {
    const next = random(20_261_225)
    const seen = new Map<string, number>()
    for (let nth = 0; nth < 2000; nth += 1) {
      const { things, answer, asking } = documents(next)
      for (const [open, work] of [[0, 0], [2, 0], [3, 10], [0, 12], [40, 40]]) {
        const asks = await sharesOf(asking, { open: open * 60, work: work * 60 })
        const every = worlds.map((world) => ({ ...world, open, work }))
        for (const { id, state, hours } of asks) {
          seen.set(state, (seen.get(state) ?? 0) + 1)
          // With no name, it is all that is said of the documents: a no, or a rule by hand that is done.
          const passes = (told: Told) => (id !== '' ? things.find((one) => one.id === id)!.passes(told) : answer(told).allow || (state === 'met' && things.every((one) => one.isSaid || !isChanged(one.passes) || one.passes(told))))
          const at = `${nth}: ${id} at ${open} and ${work}`
          if (state === 'met') expect(every.every(passes), at).toBe(true)
          if (state === 'left') expect(every.some(passes), at).toBe(false)
          if (state === 'left') expect(worlds.some((world) => LESS.some((one) => LESS.some((other) => passes({ ...world, open: open + one, work: work + other })))), at).toBe(true)
          if (state === 'over') expect([every.some(passes), isChanged(passes)], at).toEqual([false, true])
          // An amount is everybody's, or is not said.
          const thing = things.find((one) => one.id === id)
          if (hours?.needed && thing && !thing.facts.includes('meetings')) expect(amountsFor(thing).every((one) => one * 60 === hours.needed), at).toBe(true)
        }
        // As a page says it: with a word beside each, or that it depends on something, or that they give no reason.
        const word = shareIn(asks)
        const states = asks.map(({ state }) => state)
        expect(word === 'left').toBe(states.includes('left'))
        if (word === 'met') expect(states.includes('met') && states.every((state) => state === 'met' || state === 'unkept')).toBe(true)
        // Nothing that hours would change stands in the way of somebody who is done.
        if (word === 'met') for (const { id, isSaid, passes } of things) if (isSaid && isChanged(passes)) expect(every.every(passes), `${nth}: ${id}`).toBe(true)
      }
    }
    // It was put to the test.
    for (const state of ['met', 'left', 'over', 'depends', 'unsaid', 'unkept']) expect(seen.get(state) ?? 0, state).toBeGreaterThan(50)
  })

  /** Documents of a few rules, asked in their order: each what is in the way, by its name. */
  const ruled = (rules: Record<string, (told: Told) => boolean>, asks: Record<string, string[]>, isFirst = false): Asking => ({
    names: { open: 'open', work: 'work' },
    facts: FACTS.filter(({ id }) => Object.values(asks).flat().includes(id)),
    requirements: Object.entries(asks).map(([id, facts]) => ({ id, facts, reason: id })),
    decide: async (told) => {
      const left = Object.keys(rules).filter((id) => rules[id](told))
      return { allow: left.length === 0, reasons: Object.fromEntries((isFirst ? left.slice(0, 1) : left).map((id) => [id, id])) }
    },
    found: new Map(),
  })
  const states = async (asking: Asking, open: number, work: number) => (await sharesOf(asking, { open: open * 60, work: work * 60 })).map(({ id, state }) => `${id} ${state}`)

  it('are not done for want of a word, where the rules name one thing at a time', async () => {
    const opens = { open: (told: Told) => Number(told.open) < 5 }
    const works = { work: (told: Told) => Number(told.work) < 10 }
    const joins = { committee: (told: Told) => told.committee !== true }
    const asks = { open: ['open'], work: ['work'] }
    for (const rules of [{ ...opens, ...works }, { ...works, ...opens }]) {
      expect(await states(ruled(rules, asks, true), 0, 0)).toEqual(['open left', 'work left'])
      expect(await states(ruled(rules, asks, true), 5, 0)).toEqual(['open met', 'work left'])
      expect(await states(ruled(rules, asks, true), 0, 10)).toEqual(['open left', 'work met'])
      expect(await states(ruled(rules, asks, true), 5, 10)).toEqual(['open met', 'work met'])
    }
    // Behind something that is not known here, each is what it is once that is out of the way.
    for (const rules of [{ ...joins, ...opens, ...works }, { ...opens, ...joins, ...works }]) expect(await states(ruled(rules, { ...asks, committee: ['committee'] }, true), 5, 0)).toEqual(['open met', 'work left', 'committee unkept'])
    // And where it never is: they say no, and not whether it is for this.
    expect(await states(ruled({ never: () => true, ...works }, { work: ['work'] }, true), 0, 0)).toEqual(['work unsaid', 'never unkept'])
  })

  it('show how many are asked only where that is the same for everybody', async () => {
    const key = ruled({ work: (told) => Number(told.work) < (told.committee === true ? 25 : 10) }, { work: ['work', 'committee'] })
    const at = async (asking: Asking, work: number) => (await sharesOf(asking, { open: 0, work: work * 60 })).map(({ state, hours }) => [state, hours])
    expect([await at(key, 4), await at(key, 12), await at(key, 25)]).toEqual([[['left', { minutes: 240 }]], [['depends', { minutes: 720 }]], [['met', { minutes: 1500 }]]])
    // Whom none are asked of is no other number.
    const unless = ruled({ work: (told) => Number(told.work) < 10 && told.committee !== true }, { work: ['work', 'committee'] })
    expect(await at(unless, 4)).toEqual([['depends', { minutes: 240, needed: 600 }]])
  })

  it('show no number where one step on the way to it can’t be told', async () => {
    // Five hours of it: but from the first on, something else is named in its place.
    const asking: Asking = {
      ...ruled({}, { work: ['work'] }),
      decide: async (told) => {
        const [one] = Number(told.work) >= 5 ? [] : Number(told.work) < 1 ? ['work'] : ['late']
        return { allow: one === undefined, reasons: one === undefined ? {} : { [one]: one } }
      },
    }
    const [work] = await sharesOf(asking, { open: 0, work: 0 })
    expect(work).toMatchObject({ id: 'work', state: 'left' })
    expect(work.hours?.needed).toBeUndefined()
  })

  it('show no number where that turns on the other kind of hours, which the documents do not say', async () => {
    for (const isIn of [(told: Told) => Number(told.work) < 4 + Number(told.open) / 2, (told: Told) => Number(told.work) < 10 && Number(told.open) < 5]) {
      const [work] = await sharesOf(ruled({ work: isIn }, { work: ['work'] }), { open: 0, work: 120 })
      expect(work).toEqual({ id: 'work', words: 'work', state: 'left', unkept: [], hours: { minutes: 120 } })
    }
  })

  it('are told the same where the documents do not say what a thing goes by, as where they do not say it is asked', async () => {
    const works = { work: (told: Told) => Number(told.work) < 10 }
    const all = { id: '', words: null, state: 'met', unkept: [] }
    for (const asks of [{ work: [] }, {}] as Record<string, string[]>[]) {
      expect(await sharesOf(ruled(works, asks), { open: 0, work: 0 })).toEqual([{ id: 'work', words: 'work', state: 'left', unkept: [] }])
      expect(await sharesOf(ruled(works, asks), { open: 0, work: 600 })).toEqual([all])
    }
  })

  it('are never done where the documents say no to them, however that goes by hours', async () => {
    const between = { work: (told: Told) => Number(told.work) < 10 || Number(told.work) > 50 }
    const asking = ruled({ open: (told) => Number(told.open) < 5, ...between }, { open: ['open'], work: ['work'] })
    const word = async (open: number, work: number) => shareIn(await sharesOf(asking, { open: open * 60, work: work * 60 }))
    expect([await word(5, 5), await word(5, 20), await word(5, 60), await word(0, 20)]).toEqual([undefined, 'met', undefined, 'left'])
  })

  it('are more than what is asked, and not still to do, where fewer would do', async () => {
    const most = ruled({ work: (told) => Number(told.work) > 40 }, { work: ['work'] })
    expect([await states(most, 0, 40), await states(most, 0, 41)]).toEqual([['work met'], ['work over']])
  })
})

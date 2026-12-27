import type { AskedFact, AskedRequirement } from '@fairgarden/policy'
import type { Minutes } from './hours-written.ts'

/**
 * How somebody's hours stand against what the organization's documents ask,
 * each thing by itself. The rules say, by being asked: with the hours there
 * are, and with others. This service knows of hours and of nothing else they
 * may go by, as whether somebody is on a committee, so each of those is tried
 * every way it could be. Something is done only where it is so whichever way,
 * and left to do only where it is not so either way, and more hours would help.
 *
 * It runs no policy by itself: see `decideShare` in `policy.ts`.
 */

/** One of the things the documents ask of a member in a year or a month, in their words. */
export interface ShareAsk {
  id: string
  /** Null where they give no words: of a no that says no more, or of a rule that is done and says nothing while it is. */
  words: string | null
  /**
   * - `met`: done, whatever is not known here.
   * - `left`: not done, whatever is not known here, and more hours would do.
   * - `over`: not done, and there are too many for it.
   * - `depends`: it goes by hours, and by something this service does not know.
   * - `unsaid`: they say no, and not whether it is for this too.
   * - `unkept`: no number of hours changes it.
   */
  state: 'met' | 'left' | 'over' | 'depends' | 'unsaid' | 'unkept'
  /** Where it is hours of one kind: how many minutes there are, and how many it takes, unless that depends on something this service does not know. */
  hours?: { minutes: number; needed?: number }
  /** What else it goes by, in the documents' words. */
  unkept: string[]
  /** Of one that is `unkept`: they say no to it, and that it goes by hours, though none of those tried would do. */
  isNo?: true
}

type Fact = boolean | number | string
type Facts = Record<string, Fact>

/** What the rules answer, given everything they are told. */
export interface Answer {
  allow?: boolean
  reasons?: Record<string, string>
  /** What they would have to be told first: until then they say nothing else. */
  missing?: string[]
}

export interface Asking {
  /** The two kinds of hours, by what the documents call them. */
  names: Record<keyof Minutes, string>
  facts: readonly AskedFact[]
  requirements: readonly AskedRequirement[]
  decide: (facts: Facts) => Promise<Answer>
  /** Facts beside hours that `decide` knows, as whether somebody's dues are paid: they are what they are, unless it is told otherwise. */
  known?: ReadonlySet<string>
  /** What was found out about each thing whoever's hours they are: kept for as long as the rules, and what is known, are the same. */
  found: Map<string, Promise<unknown>>
}

/** More hours than there are in a year, to see whether they would do. */
const PLENTY = 10_000
/** How many ways round somebody's share is tried, at most, for each thing. */
const MOST_WAYS = 64
/** A no that gives no reason, among the things that stand in the way. */
const NO_WORDS = ''

/** What a fact could be: every answer there is, but of a number only two. */
const answersTo = ({ type, choices = [] }: AskedFact): Fact[] => (type === 'yes-no' ? [false, true] : type === 'choice' ? (choices.length > 0 ? choices.map(({ id }) => id) : ['']) : [0, PLENTY])
const hasEveryAnswer = ({ type, choices = [] }: AskedFact): boolean => type === 'yes-no' || (type === 'choice' && choices.length > 0)
/** Whether a few facts can be tried every way round there is. */
const canTry = (facts: readonly AskedFact[]): boolean => facts.every(hasEveryAnswer) && facts.reduce((ways, fact) => ways * answersTo(fact).length, 1) <= MOST_WAYS

/** Every way round a few facts can be. */
const waysOf = (facts: readonly AskedFact[]): Facts[] => facts.reduce<Facts[]>((ways, fact) => ways.flatMap((way) => answersTo(fact).map((answer) => ({ ...way, [fact.id]: answer }))), [{}])

const isUntold = ({ missing = [] }: Answer): boolean => missing.length > 0

/** What an answer says is in the way: nothing, where it is a yes. */
const namedIn = ({ allow, reasons = {} }: Answer): string[] => (allow !== true && Object.keys(reasons).length === 0 ? [NO_WORDS] : Object.keys(reasons))

/** How many hours of each kind to try, to see whether something goes by them at all. */
const TRIED: readonly Minutes[] = [0, PLENTY * 60].flatMap((open) => [0, PLENTY * 60].map((work) => ({ open, work })))

/** Each thing the documents ask, and how these hours stand against it. */
export const sharesOf = async ({ names, facts, requirements, decide, known, found }: Asking, minutes: Minutes): Promise<ShareAsk[]> => {
  const isHours = (id: string) => id === names.open || id === names.work
  const others = facts.filter(({ id }) => !isHours(id) && !known?.has(id))
  const labels = (of: readonly AskedFact[]) => of.map(({ label }) => label)

  const asked = requirements.map(({ id, reason, facts: by }) => {
    const unknown = others.filter((fact) => by.includes(fact.id))
    return { id, reason, by, unknown, isKnown: by.some((one) => known?.has(one)), isTried: canTry(unknown), kinds: (['open', 'work'] as const).filter((kind) => by.includes(names[kind])) }
  })
  // Everything not known filled in, every way there is. Where that is too many, each another way by itself, and all that one thing goes by together.
  const isEveryWay = canTry(others)
  const [usual, opposite] = [0, -1].map((nth): Facts => Object.fromEntries(others.map((fact) => [fact.id, answersTo(fact).at(nth)!])))
  const several = isEveryWay ? waysOf(others) : [usual, opposite, ...others.flatMap((fact) => waysOf([fact])), ...asked.flatMap(({ kinds, isTried, unknown }) => (kinds.length > 0 && isTried ? waysOf(unknown).flatMap((way) => [way, { ...opposite, ...way }]) : []))]
  const ways = [...new Map(several.map((way) => ({ ...usual, ...way })).map((way) => [JSON.stringify(way), way])).values()]

  // What is known could have been otherwise: only then does a rule name what stands in the way of it, and that it doesn't now says something.
  const ofKnown = facts.filter(({ id }) => known?.has(id))
  const everyTurn = canTry(ofKnown) ? waysOf(ofKnown) : [{}]
  const turned = everyTurn.length * ways.length <= MOST_WAYS * 4 ? everyTurn : [everyTurn[0], everyTurn.at(-1)!]

  const answers = new Map<string, Promise<Answer>>()
  const answerTo = (way: Facts, { open, work }: Minutes): Promise<Answer> => {
    const told = { ...way, [names.open]: open / 60, [names.work]: work / 60 }
    const key = JSON.stringify(told)
    const answer = answers.get(key) ?? decide(told)
    answers.set(key, answer)
    return answer
  }
  const told = await Promise.all(ways.map((way) => answerTo(way, minutes)))

  /** Found out once, whoever's hours they are. */
  const once = <Found,>(what: string, find: () => Promise<Found>): Promise<Found> => {
    const before = found.get(what) as Promise<Found> | undefined
    if (before) return before
    const now = find()
    found.set(what, now)
    now.catch(() => found.delete(what))
    return now
  }
  /** What is in the way together, in any of the answers there are to be had with none or plenty: each of those once. */
  const together = () =>
    once('together', async () => {
      const tried = (await Promise.all(ways.flatMap((way) => turned.flatMap((other) => TRIED.map((hours) => answerTo({ ...way, ...other }, hours)))))).filter((answer) => !isUntold(answer))
      return [...new Map(tried.map(namedIn).map((all) => [JSON.stringify([...all].sort()), all])).values()]
    })

  /**
   * Whether something is in the way, with so many hours. A no can name one thing
   * and keep quiet about the next: that it does not name this one says something
   * only where it would have, as it did where it named this one beside
   * everything else it names now. Undefined where it can't be told.
   */
  const stands = async (id: string, way: Facts, hours: Minutes): Promise<boolean | undefined> => {
    const answer = await answerTo(way, hours)
    if (isUntold(answer)) return undefined
    const now = namedIn(answer)
    if (now.length === 0 || now.includes(id)) return now.length > 0
    return (await together()).some((all) => all.includes(id) && now.every((one) => all.includes(one))) ? false : undefined
  }
  const standsNow = (id: string) => Promise.all(ways.map((way) => stands(id, way, minutes)))
  /** Whether it is out of the way with some of these hours, some way round. */
  const isOutWith = async (id: string, some: readonly Minutes[]): Promise<boolean> => {
    for (const hours of some) if ((await Promise.all(ways.map((way) => stands(id, way, hours)))).includes(false)) return true
    return false
  }
  /** Whether any number of hours changes it, some way round. Undefined where nothing shows that, and it can't always be told. */
  const goesByHours = (id: string) =>
    once(`goes ${id}`, async () => {
      let isTold = true
      for (const way of ways) {
        const all = await Promise.all(TRIED.map((hours) => stands(id, way, hours)))
        if (all.includes(true) && all.includes(false)) return true
        isTold &&= !all.includes(undefined)
      }
      return isTold ? false : undefined
    })
  /** What would do of something that is in the way whichever way: more hours, or fewer. */
  const wayOut = async (id: string): Promise<'left' | 'over' | 'unkept' | 'depends'> => {
    const goes = await goesByHours(id)
    if (goes === false) return 'unkept'
    const plenty = PLENTY * 60
    if (await once(`more ${id}`, () => isOutWith(id, [{ open: plenty, work: plenty }]))) return 'left'
    if (await isOutWith(id, [{ ...minutes, open: plenty }, { ...minutes, work: plenty }])) return 'left'
    return goes ? 'over' : 'depends'
  }

  /** The ways in which everything that one thing goes by is the same: what it is in one of them, it is in all. */
  const alike = (unknown: readonly AskedFact[]): Facts[][] => [...Map.groupBy(ways, (way) => JSON.stringify(unknown.map(({ id }) => way[id]))).values()]
  /** The same whatever there is of the other kind of hours: with plenty of them, or none, they are not what is in the way. */
  const apart = (kinds: readonly (keyof Minutes)[], hours: Minutes): Minutes[] =>
    kinds.length === 1 ? [PLENTY * 60, 0].map((many) => ({ open: many, work: many, [kinds[0]]: hours[kinds[0]] })) : []

  /** The fewest minutes of one kind with which it is out of the way: each number that is, some way round, and whether that could be told every way. */
  const amountsOf = (id: string, kind: keyof Minutes, unknown: readonly AskedFact[]) =>
    once(`needs ${id}`, async () => {
      const amounts = new Set<number>()
      /** None, where it takes none, or where no number of them would do. Undefined once one step on the way can't be told. */
      const fewestIn = async (way: Facts, nth: number): Promise<number | 'none' | undefined> => {
        const at = async (many: number) => stands(id, way, apart([kind], { open: many, work: many })[nth])
        let [short, enough] = [0, PLENTY * 60]
        const [least, most] = [await at(short), await at(enough)]
        if (least === undefined || most === undefined) return undefined
        if (!least || most) return 'none'
        while (enough - short > 1) {
          const between = Math.floor((short + enough) / 2)
          const isIn = await at(between)
          if (isIn === undefined) return undefined
          if (isIn) short = between
          else enough = between
        }
        return enough
      }
      let isTold = true
      for (const same of alike(unknown)) {
        // With plenty of the other kind, and with none: it says nothing of that one, and may go by it all the same.
        const each: (number | 'none')[] = []
        for (const nth of [0, 1]) {
          let fewest: Awaited<ReturnType<typeof fewestIn>>
          for (const way of same) fewest ??= await fewestIn(way, nth)
          if (fewest !== undefined) each.push(fewest)
        }
        for (const one of each) if (one !== 'none') amounts.add(one)
        isTold &&= each.length > 0 && each.every((one) => one === each[0])
      }
      return { amounts: [...amounts], isTold }
    })

  // One that says nothing of what it goes by is as one that is written by hand.
  const saying = asked.filter(({ by }) => by.length > 0)
  const theirs = await Promise.all(
    saying.map(async ({ id, reason, by, unknown, isKnown, isTried, kinds }): Promise<ShareAsk> => {
      const words = reason ?? told.find(({ reasons }) => reasons && Object.hasOwn(reasons, id))?.reasons?.[id] ?? facts.filter((fact) => by.includes(fact.id)).map(({ label }) => label).join(', ')
      if (kinds.length === 0 && !isKnown) return { id, words, state: 'unkept', unkept: labels(unknown) }
      /** What is known of it, in each case that it can tell apart. */
      const cases = await Promise.all(
        alike(unknown).map(async (same) => {
          for (const hours of [minutes, ...apart(kinds, minutes)]) {
            const all = new Set(await Promise.all(same.map((way) => stands(id, way, hours))))
            all.delete(undefined)
            if (all.size > 0) return [...all]
          }
          return []
        })
      )
      const [isIn, isOut] = [cases.some((all) => all.includes(true)), cases.some((all) => all.includes(false))]
      const isSure = cases.every((all) => all.length === 1)
      const isAny = told.some(isUntold) || !isTried
      const { amounts, isTold } = kinds.length === 1 && !told.some(isUntold) ? await amountsOf(id, kinds[0], unknown) : { amounts: [], isTold: false }
      const hours = amounts.length > 0 ? { hours: { minutes: minutes[kinds[0]], ...(amounts.length === 1 && isTold ? { needed: amounts[0] } : {}) } } : {}
      const as = async (): Promise<ShareAsk['state']> => {
        if (isAny) return 'depends'
        if (isSure && !isIn) return 'met'
        // No number of hours changes it, and something else that is known here does.
        if (isSure && !isOut) return isKnown && (await goesByHours(id)) === false ? 'left' : wayOut(id)
        if (isIn && !isKnown && (await goesByHours(id)) === false) return 'unkept'
        return unknown.length > 0 || (isIn && isOut) ? 'depends' : 'unsaid'
      }
      const state = await as()
      // Where it turned on something it does not say it goes by, that could be any of them.
      return { id, words, state, unkept: labels(state === 'depends' && unknown.length === 0 ? others : unknown), ...(state === 'unkept' ? { isNo: true as const } : hours) }
    })
  )

  // What a rule written by hand says, which its METADATA does not; and a no that gives no reason. Neither says what it goes by, so that could be anything.
  const named = new Set(saying.map(({ id }) => id))
  const byHandIn = (some: readonly string[][]) => [...new Set(some.flat())].filter((id) => !named.has(id))
  const byHand = byHandIn(told.filter((answer) => !isUntold(answer)).map(namedIn))
  const more = await Promise.all(
    byHand.map(async (id): Promise<ShareAsk> => {
      const words = told.find(({ reasons }) => reasons && Object.hasOwn(reasons, id))?.reasons?.[id] ?? null
      if (!(await goesByHours(id))) return { id, words, state: 'unkept', unkept: [] }
      const isIn = isEveryWay && (await standsNow(id)).every((one) => one === true)
      return isIn ? { id, words, state: await wayOut(id), unkept: [] } : { id, words, state: 'depends', unkept: labels(others) }
    })
  )
  const asks = [...theirs, ...more]
  // They would have to be told something that they do not say how to ask for.
  if (asks.length === 0 && told.every(isUntold)) return [{ id: NO_WORDS, words: null, state: 'unkept', unkept: [] }]
  // Such a rule says nothing once it is done. That one is, is known by asking with other hours.
  const quiet = byHandIn(await together()).filter((id) => !byHand.includes(id))
  if (quiet.length === 0) return asks
  const isDone = isEveryWay && (await Promise.all(quiet.map(standsNow))).flat().every((one) => one === false)
  // Where something else is known to be done, or is not, this need not be said, unless it can't be sure.
  if (asks.some(({ state }) => (isDone ? state !== 'unkept' : state !== 'unkept' && state !== 'met'))) return asks
  return [...asks, { id: NO_WORDS, words: null, state: isDone ? 'met' : others.length > 0 ? 'depends' : 'unsaid', unkept: isDone ? [] : labels(others) }]
}

/** What all of it comes to, in a word: done or left as far as this service can tell, and undefined where it can't, or where neither more hours nor any other number of them is known to do. */
export const shareIn = (asks: readonly ShareAsk[] | undefined): 'met' | 'left' | undefined => {
  const by = (asks ?? []).filter(({ state, isNo }) => state !== 'unkept' || isNo)
  if (by.some(({ state }) => state === 'left')) return 'left'
  return by.length > 0 && by.every(({ state }) => state === 'met') ? 'met' : undefined
}

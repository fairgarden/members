'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { chosenIn } from '@fairgarden/members/lib/chosen'
import { answerAsk, askForArrangement, duesStandOf, duesYears, pickWay, recordDues, takeAskBack, takenFor, toRecordBy } from '@fairgarden/members/lib/dues'
import { isSameWay, PRESENT_WAY } from '@fairgarden/members/lib/dues-ways'
import { duesIn, LONGEST_ASK, moneyIn, readAs, type DuesWrongs, type TypedDues } from '@fairgarden/members/lib/dues-written'
import { memberById, yearAt } from '@fairgarden/members/lib/hours'
import { latestFor, wordsOf, yearNow } from '@fairgarden/members/lib/hours-written'
import { href, type Place } from '@fairgarden/members/lib/href'
import { STAYS } from '@fairgarden/members/lib/kept-form'
import { openedBy, signInFirst, type NotTaken } from '@fairgarden/members/lib/opened'
import { duesSaid, mayKeepDues } from '@fairgarden/members/lib/policy'
import { inStanding } from '@fairgarden/members/lib/standing'

/** What became of a form about dues: what went wrong is the form's to say, in the page's language. */
export interface DuesFormState {
  /** `changed`: somebody recorded something else since the form was drawn. */
  error?: NotTaken | 'wrong' | 'changed'
  wrong?: DuesWrongs
  /** The ways to read an amount that has more than one, each as it is sent, and in the page's language. */
  readings?: { value: string; says: string }[]
  /** What they wrote, given back: without JavaScript the page is drawn again, and has nothing else to draw it from. */
  typed?: TypedDues
  whose?: string
  /** The last record there was, for the next time it is sent. */
  drawn?: number
  /** The year it was about: a new one can have begun since the page was opened. */
  year?: number
  saved?: true
  at?: number
}

/** The year a member's own form is about: the one it is, or the one that was over as they wrote. */
const lateFor = (year: unknown): number | undefined => [yearNow(), yearNow() - 1].find((one) => one === year)

/** The page of a year's dues: a member's own, or that member's for whoever keeps the record. */
const pageOf = (id: string | null, year: number) => `/dues${id === null ? '' : `/member/${encodeURIComponent(id)}`}${year === yearNow() ? '' : `/${Number(year)}`}`

/** Every page that says how somebody's dues stand. */
const drawAgain = (place: Place) => revalidatePath(href('/', place), 'layout')

/** Record how a member's dues stand, as whoever keeps that. Their own as well: a small organization can have one person who does, and it says on it who did. */
export async function record(place: Place, id: string, year: number, _before: DuesFormState, form: FormData): Promise<DuesFormState> {
  const said = (box: keyof TypedDues) => String(form.get(box) ?? '').slice(0, 1000)
  const typed: TypedDues = { for: chosenIn(form, 'for').slice(0, 13), state: chosenIn(form, 'state')[0]?.slice(0, 20) ?? '', amount: said('amount'), day: said('day'), how: said('how'), meant: chosenIn(form, 'meant')[0]?.slice(0, 1000) }
  const sent = { typed, whose: String(form.get('whose') ?? '').slice(0, 64), drawn: Number(form.get('drawn') ?? NaN), year: Number(year), at: Date.now() }
  const { site, member, refused } = await openedBy(place, form)
  if (refused) return { ...sent, error: refused }
  const [theirs, dues] = await Promise.all([memberById(site.tenant, String(id)), duesSaid(site)])
  // Any year that has a page for whoever keeps the record: last year's is as it was drawn, whenever it is sent.
  const about = theirs && yearAt(String(year), yearNow(), await duesYears(site.tenant, theirs.sub))
  if (!theirs || !dues || about === undefined || !Number.isInteger(sent.drawn) || !inStanding(member) || !(await mayKeepDues(site, member, 'Confirm'))) return { ...sent, error: 'outdated' }
  // By the way they pay by now, whichever that was as the form was drawn.
  const stood = await duesStandOf(site.tenant, theirs, dues, about)
  const { way, parts } = toRecordBy(dues, about, theirs.joinedAt, stood)
  const months = parts.map(({ month }) => month)
  if (typed.for.some((one) => one !== 'year' && !months.includes(Number(one)))) return { ...sent, error: 'outdated' }
  const locale = place.locale ?? 'en'
  const written = duesIn(typed, latestFor(form.get('now')), way?.currency ?? dues.currency, months, locale)
  if ('wrong' in written) return { ...sent, error: 'wrong', wrong: written.wrong, readings: written.readings?.map((one) => ({ value: readAs(one), says: moneyIn(locale, one) })) }
  // A whole year that is over says nothing of the way it was paid by, unless that was kept.
  const by = written.dues.months === null ? stood.way : way
  const settled = await recordDues(site.tenant, member.sub, theirs.sub, about, written.dues, sent.drawn, by)
  if (settled === 'gone') return { ...sent, error: 'outdated' }
  // The last part that is paid settles the year.
  if (settled.is === 'done' && written.dues.state === 'paid' && (await duesStandOf(site.tenant, theirs, dues, about)).stand.state === 'paid') await answerAsk(site.tenant, member.sub, theirs.sub, about)
  // Drawn again either way: what somebody else recorded is over the form then.
  drawAgain(place)
  if (settled.is === 'changed') return { ...sent, error: 'changed', drawn: settled.nth }
  return { typed, drawn: settled.nth, year: about, saved: true, at: sent.at }
}

/** What became of picking a way to pay. */
export interface WayState {
  /** `recorded`: something is recorded of the year by now, and it is whoever keeps the record's to change. */
  error?: NotTaken | 'wrong' | 'recorded'
  way?: string
  whose?: string
  /** The one that is picked by now, and the year it is for. */
  drawn?: string
  year?: number
  saved?: true
  at?: number
}

/** Pick the way a year's dues are paid by, out of those there are now, or keep the one there is: a member their own, or whoever keeps the record a member's, by their `id`. */
export async function choose(place: Place, id: string | null, year: number, _before: WayState, form: FormData): Promise<WayState> {
  const sent = { way: chosenIn(form, 'way')[0]?.slice(0, 200) ?? '', whose: String(form.get('whose') ?? '').slice(0, 64), at: Date.now() }
  const { site, member, refused } = await openedBy(place, form)
  // Which ways there are is not on a page that is drawn for nobody.
  if (refused === 'signed-out' && !form.has(STAYS)) return signInFirst(place, pageOf(id, year))
  if (refused) return { ...sent, error: refused }
  const [theirs, dues, keeps] = await Promise.all([id === null ? member : memberById(site.tenant, String(id)), duesSaid(site), inStanding(member) && mayKeepDues(site, member, 'Confirm')])
  const about = theirs && (id === null ? lateFor(year) : yearAt(String(year), yearNow(), await duesYears(site.tenant, theirs.sub)))
  if (!dues || !theirs || about === undefined || (id !== null && !keeps)) return { ...sent, error: 'outdated' }
  if (!sent.way) return { ...sent, error: 'wrong' }
  const present = (await duesStandOf(site.tenant, theirs, dues, about)).way
  const offered = dues.ways.find((one) => one.id === sent.way)
  // The one they are on asks what it did when they came to be on it, whatever the documents ask by now.
  const way = sent.way === PRESENT_WAY || (present && offered && isSameWay(present, offered)) ? present : offered && takenFor(offered, dues, about)
  if (!way) return { ...sent, error: 'outdated' }
  const outcome = await pickWay(site.tenant, member.sub, theirs.sub, about, way, String(form.get('drawn') ?? ''), keeps)
  drawAgain(place)
  if (outcome !== 'done') return { ...sent, error: outcome === 'recorded' ? outcome : 'outdated' }
  return { way: sent.way, whose: sent.whose, drawn: way.id, year: about, saved: true, at: sent.at }
}

/** What became of asking for another arrangement. */
export interface AskState {
  error?: NotTaken | 'wrong'
  wrong?: 'missing' | 'too-long'
  words?: string
  whose?: string
  /** The year it is for. */
  year?: number
  saved?: true
  at?: number
}

/** Ask whoever keeps the record for another arrangement, for the year that the form was drawn in. Somebody whose membership is on hold may as well: it can be why. */
export async function ask(place: Place, year: number, _before: AskState, form: FormData): Promise<AskState> {
  const words = String(form.get('words') ?? '').slice(0, 4000)
  const sent = { words, whose: String(form.get('whose') ?? '').slice(0, 64), at: Date.now() }
  const { site, member, refused } = await openedBy(place, form)
  if (refused) return { ...sent, error: refused }
  const about = lateFor(year)
  if (about === undefined || !(await duesSaid(site))) return { ...sent, error: 'outdated' }
  const kept = wordsOf(words)
  if (!kept || kept.length > LONGEST_ASK) return { ...sent, error: 'wrong', wrong: kept ? 'too-long' : 'missing' }
  await askForArrangement(site.tenant, member.sub, about, kept)
  drawAgain(place)
  return { words, whose: sent.whose, year: about, saved: true, at: sent.at }
}

/** Ask for nothing any more: what they wrote is deleted. */
export async function takeBack(place: Place, year: number, form: FormData): Promise<void> {
  const { site, member, refused } = await openedBy(place, form)
  if (refused === 'signed-out') return signInFirst(place, pageOf(null, year))
  if (member) {
    await takeAskBack(site.tenant, member.sub, Number(year))
    drawAgain(place)
  }
  redirect(href(pageOf(null, year), place))
}

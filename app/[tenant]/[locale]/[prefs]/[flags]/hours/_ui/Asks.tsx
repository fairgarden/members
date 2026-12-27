'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Form, FormActions } from '@fairgarden/design/forms/form'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { clockHere, lengthTyped, type HoursKind, type Typed } from '@fairgarden/members/lib/hours-written'
import { draftOf, keepDraft } from '@fairgarden/members/lib/ui/drafts'
import { Note, Section } from '@fairgarden/members/lib/ui/Page'
import { goToBox } from '@fairgarden/members/lib/ui/go-to-box'
import { useSending } from '@fairgarden/members/lib/ui/sending'
import type { AnswerState } from '../actions'
import { LocaleHours } from '../_locales'
import { LengthBoxes, saidAfter, useWrongs } from './boxes'
import { HoursRefused } from './HoursRefused'
import styles from './hours.module.css'

/** What somebody is asked: whether they worked with whoever logged it. The days and the lengths are in the page's language already. */
export interface Ask {
  /** The entry it is about, and how that stands: a yes is to this, and to nothing it says later. */
  id: string
  drawn: string
  by: string | null
  day: string
  start: string | null
  length: string
  kind: HoursKind
  what: string
  minutes: number
}

type Length = Pick<Typed, 'hours' | 'minutes'>
/** What became of one: `year` is where it is theirs now, unless that is this one. */
type Answer = Required<Pick<AnswerState, 'is'>> & Pick<AnswerState, 'year'>

const isSame = (one: Ask, other: Ask) => JSON.stringify(one) === JSON.stringify(other)
/** What was begun in one of them goes by: whoever is asked, and about what. */
const draftFor = (whose: string | null, id: string) => `${whose} asked ${id}`

/** That it was answered. */
const Answered = ({ is, year }: Answer) => (
  <Alert
    status={is === 'added' ? 'success' : 'info'}
    statusLabel={is === 'added' ? <Locale.StatusSuccess /> : <Locale.StatusInformation />}
    title={{ added: year === undefined ? <LocaleHours.Added /> : <LocaleHours.AddedIn year={String(year)} />, 'not-added': <LocaleHours.NotAdded />, already: <LocaleHours.AlreadyAdded /> }[is]}
  />
)

/**
 * What waits for somebody's answer. Nothing is logged for them without it.
 * All of them have one answer between them, so that without JavaScript there
 * is a place to say what became of one that is not here any more.
 */
export function Asks({ asks, action, whose, signIn, again }: { asks: readonly Ask[]; action: (state: AnswerState, form: FormData) => Promise<AnswerState>; whose: string | null; signIn: string; again: string }) {
  const { state, came, isFirst, submit, onSubmit, pending } = useSending<AnswerState>(action, {
    prepare: (sending) => sending.set('now', clockHere()),
    back: (sending) => ({ entry: String(sending.get('entry')) }),
  })
  /** What each was answered with here, and how tall it was: it says so in its place, and nothing under it moves. */
  const [done, setDone] = useState<Record<string, Answer & { height?: number }>>({})
  const [height, setHeight] = useState<number>()
  const places = useRef(new Map<string, HTMLElement>())

  const [settled, setSettled] = useState(state)
  if (state !== settled) {
    setSettled(state)
    if (state.is && state.entry) setDone({ ...done, [state.entry]: { is: state.is, year: state.year, height } })
  }

  // As they are now, each where it was. One that was answered here stays, and so does one that is being answered, or was refused: it says why. One that has come since is under the others.
  const [there, setThere] = useState<readonly Ask[]>(asks)
  const now = [
    ...there.flatMap((one) => {
      const fresh = asks.find(({ id }) => id === one.id)
      if (fresh && !done[one.id]) return [isSame(one, fresh) ? one : fresh]
      return done[one.id] || pending || state.entry === one.id ? [one] : []
    }),
    ...asks.filter(({ id }) => !there.some((one) => one.id === id)),
  ]
  if (now.length !== there.length || now.some((one, index) => one !== there[index])) setThere(now)

  const told = useRef(came.at)
  useEffect(() => {
    if (state.at === undefined || told.current === state.at || state.error) return
    told.current = state.at
    keepDraft(draftFor(whose, state.entry ?? ''), undefined)
    // The button they pressed is gone: from here they go on to the next.
    places.current.get(state.entry ?? '')?.focus({ preventScroll: true })
  }, [state, whose])

  if (there.length === 0 && came.at === undefined) return null
  return (
    <Section title={<LocaleHours.WorkedTogether />}>
      {came.is ? <Answered is={came.is} year={came.year} /> : null}
      {/* Somebody signed out as they answered, or nobody asks that any more. */}
      {came.error && !there.some(({ id }) => id === came.entry) ? <HoursRefused error={came.error} signIn={signIn} again={again} /> : null}
      {there.map((ask) => (
        <div
          key={ask.id}
          ref={(place) => {
            if (place) places.current.set(ask.id, place)
            return () => void places.current.delete(ask.id)
          }}
          tabIndex={-1}
          className={styles.ask}
          style={{ minBlockSize: done[ask.id]?.height }}
        >
          {done[ask.id] ? (
            <Answered {...done[ask.id]} />
          ) : (
            <OneAsk
              ask={ask}
              whose={whose}
              state={state.entry === ask.id ? state : undefined}
              isFirst={isFirst}
              isPending={pending}
              submit={submit}
              onSubmit={(event) => {
                setHeight(places.current.get(ask.id)?.getBoundingClientRect().height)
                onSubmit(event)
              }}
              signIn={signIn}
              again={again}
            />
          )}
        </div>
      ))}
    </Section>
  )
}

/** The length in its boxes, as it is drawn: anew once the entry says another. */
interface Drawing {
  ask: Ask
  typed: Length
  nth: number
}

function OneAsk({
  ask,
  whose,
  state,
  isFirst,
  isPending,
  submit,
  onSubmit,
  signIn,
  again,
}: { ask: Ask; whose: string | null; /** What came of the last answer, where that was to this. */ state: AnswerState | undefined; isPending: boolean; signIn: string; again: string } & Pick<ReturnType<typeof useSending<AnswerState>>, 'isFirst' | 'submit' | 'onSubmit'>) {
  const form = useRef<HTMLFormElement>(null)
  const refusal = useRef<HTMLDivElement>(null)
  const no = useId()
  const key = draftFor(whose, ask.id)
  const [drawing, setDrawing] = useState<Drawing>(() => ({
    ask,
    typed: isFirst && state?.hours !== undefined ? { hours: state.hours, minutes: state.minutes ?? '' } : (draftOf<Length>(key) ?? lengthTyped(ask.minutes)),
    nth: 0,
  }))
  // It says something else by now. How long it was goes along, unless they had typed another length.
  if (drawing.ask.drawn !== ask.drawn) setDrawing({ ask, typed: draftOf<Length>(key) ?? lengthTyped(ask.minutes), nth: drawing.nth + 1 })
  const remember = useCallback(() => {
    if (form.current === null || whose === null) return
    const sending = new FormData(form.current)
    const [typed, before] = [{ hours: String(sending.get('hours') ?? ''), minutes: String(sending.get('minutes') ?? '') }, lengthTyped(drawing.ask.minutes)]
    keepDraft(key, typed.hours === before.hours && typed.minutes === before.minutes ? undefined : typed)
  }, [key, whose, drawing])
  // As the page's JavaScript arrives too: they may have begun by then.
  useEffect(remember, [remember])

  const wrongs = useWrongs('')
  // The same from one drawing to the next, or what is said of a box comes back as somebody types in it.
  const wrongIn = (of: AnswerState | undefined) => ({ of, errors: of?.error === 'wrong' ? wrongs(of.wrong) : undefined })
  const [wrong, setWrong] = useState(() => wrongIn(state))
  if (wrong.of !== state) setWrong(wrongIn(state))
  const said = state?.error === 'wrong' ? wrongs(state.wrong) : {}
  const first = said.hours ? 'hours' : said.minutes ? 'minutes' : undefined
  const [at, error] = [state?.at, state?.error]
  const told = useRef(isFirst ? at : undefined)
  useEffect(() => {
    if (at === undefined || told.current === at || !error) return undefined
    told.current = at
    if (first) return goToBox(form.current, first)
    refusal.current?.scrollIntoView({ block: 'nearest' })
    return undefined
  }, [at, error, first])

  const { id, drawn, by, day, start, length, kind, what, minutes } = ask
  const which = (
    <>
      <input type="hidden" name="whose" value={whose ?? ''} autoComplete="off" />
      <input type="hidden" name="entry" value={id} autoComplete="off" />
    </>
  )
  return (
    <>
      <Form
        ref={form}
        errors={wrong.errors}
        action={submit}
        onSubmit={onSubmit}
        onChange={(event) => {
          const { name: box } = event.target as unknown as HTMLInputElement
          setWrong((was) => ({ ...was, errors: saidAfter(was.errors, box) }))
          setTimeout(remember)
        }}
        busy={isPending}
      >
        {which}
        <input type="hidden" name="answer" value="yes" autoComplete="off" />
        <input type="hidden" name="drawn" value={drawn} autoComplete="off" />
        <input type="hidden" name="was" value={minutes} autoComplete="off" />
        <div className={styles.said}>
          <p>{by === null ? <LocaleHours.SomebodySays day={day} /> : <LocaleHours.TheySay name={by} day={day} />}</p>
          <blockquote dir="auto" className={styles.words}>
            {what}
          </blockquote>
          <Note>
            {length}
            {start ? ` · ${start}` : null}
            {' · '}
            {kind === 'open' ? <Locale.KeepingOpen /> : <Locale.OtherWork />}
          </Note>
        </div>
        <LengthBoxes key={drawing.nth} {...drawing.typed} opensAt={isFirst ? first : undefined} />
        <Note>
          <LocaleHours.ChangeLengthNote />
        </Note>
        <FormActions>
          {/* Of the other form: Enter in a box here is never a no, and what is said of a box keeps nobody from one. */}
          <Button type="submit" form={no} variant="text">
            <LocaleHours.WasNotThere />
          </Button>
          <Button type="submit" variant="solid">
            <LocaleHours.AddToMine />
          </Button>
        </FormActions>
        {error ? (
          <div ref={refusal} key={at} className={styles.refused}>
            <HoursRefused error={error} says={error === 'changed' ? <LocaleHours.ChangedByThem /> : Object.values(said).join(' ')} isRead={isFirst || !first} signIn={signIn} again={again} />
          </div>
        ) : null}
      </Form>
      <form id={no} action={submit} onSubmit={onSubmit} hidden>
        {which}
        <input type="hidden" name="answer" value="no" autoComplete="off" />
      </form>
    </>
  )
}
